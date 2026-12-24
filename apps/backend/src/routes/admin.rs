use std::collections::HashMap;

use axum::{
    extract::{Path, Query, State},
    routing::{delete, get, patch},
    Json, Router,
};
use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::{FromRow, PgPool};

use crate::{
    auth::extractors::AdminContext,
    error::{AppError, AppResult},
    models::{Admin, AdminPublic, AdminRole, CalendarEvent, Device, User, UserPublic, Wardrobe},
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/admin/dashboard/stats", get(dashboard_stats))
        .route("/admin/users", get(list_users))
        .route("/admin/users/{id}", get(user_detail).delete(delete_user))
        .route("/admin/wardrobe", get(list_wardrobe))
        .route("/admin/wardrobe/stats", get(wardrobe_stats))
        .route("/admin/wardrobe/{id}", delete(delete_wardrobe_item))
        .route("/admin/events", get(list_events))
        .route("/admin/events/stats", get(event_stats))
        .route("/admin/events/{id}", delete(delete_event))
        .route("/admin/account", delete(delete_account))
        .route("/admin/settings", patch(update_settings))
}

#[derive(Debug, Deserialize)]
struct PageQuery {
    search: Option<String>,
    page: Option<i64>,
    limit: Option<i64>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SettingsBody {
    #[serde(default)]
    dark_mode: Option<bool>,
    #[serde(default)]
    role: Option<AdminRole>,
}

#[derive(Debug, FromRow, Serialize)]
#[serde(rename_all = "camelCase")]
struct RecentUserView {
    id: i32,
    #[sqlx(rename = "firstName")]
    first_name: String,
    #[sqlx(rename = "lastName")]
    last_name: String,
    email: String,
    #[serde(with = "crate::models::datetime")]
    #[sqlx(rename = "createdAt")]
    created_at: NaiveDateTime,
}

#[derive(Debug, FromRow)]
struct AdminUserRow {
    id: i32,
    #[sqlx(rename = "firstName")]
    first_name: String,
    #[sqlx(rename = "lastName")]
    last_name: String,
    email: String,
    phone: Option<String>,
    #[sqlx(rename = "useCelsius")]
    use_celsius: bool,
    #[sqlx(rename = "darkMode")]
    dark_mode: bool,
    #[sqlx(rename = "createdAt")]
    created_at: NaiveDateTime,
    #[sqlx(rename = "updatedAt")]
    updated_at: NaiveDateTime,
    #[sqlx(rename = "wardrobeCount")]
    wardrobe_count: i64,
    #[sqlx(rename = "eventCount")]
    event_count: i64,
    #[sqlx(rename = "deviceCount")]
    device_count: i64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct AdminUserView {
    id: i32,
    first_name: String,
    last_name: String,
    email: String,
    phone: Option<String>,
    use_celsius: bool,
    dark_mode: bool,
    #[serde(with = "crate::models::datetime")]
    created_at: NaiveDateTime,
    #[serde(with = "crate::models::datetime")]
    updated_at: NaiveDateTime,
    #[serde(rename = "_count")]
    count: UserCounts,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct UserCounts {
    wardrobes: i64,
    calendar_events: i64,
    devices: i64,
}

#[derive(Debug, FromRow)]
struct Owner {
    id: i32,
    #[sqlx(rename = "firstName")]
    first_name: String,
    #[sqlx(rename = "lastName")]
    last_name: String,
    email: String,
}

impl AdminUserRow {
    fn into_view(self) -> AdminUserView {
        AdminUserView {
            id: self.id,
            first_name: self.first_name,
            last_name: self.last_name,
            email: self.email,
            phone: self.phone,
            use_celsius: self.use_celsius,
            dark_mode: self.dark_mode,
            created_at: self.created_at,
            updated_at: self.updated_at,
            count: UserCounts {
                wardrobes: self.wardrobe_count,
                calendar_events: self.event_count,
                devices: self.device_count,
            },
        }
    }
}

/// GET /admin/dashboard/stats
async fn dashboard_stats(
    _admin: AdminContext,
    State(state): State<AppState>,
) -> AppResult<Json<Value>> {
    let total_users: i64 = sqlx::query_scalar("SELECT COUNT(*)::bigint FROM users")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;
    let total_items: i64 = sqlx::query_scalar("SELECT COUNT(*)::bigint FROM wardrobes")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;
    let total_events: i64 = sqlx::query_scalar("SELECT COUNT(*)::bigint FROM calendar_events")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;

    let recent_users: Vec<RecentUserView> = sqlx::query_as(
        r#"SELECT id, "firstName", "lastName", email, "createdAt"
           FROM users ORDER BY "createdAt" DESC LIMIT 5"#,
    )
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    let recent_items: Vec<Wardrobe> =
        sqlx::query_as("SELECT * FROM wardrobes ORDER BY date_added DESC LIMIT 5")
            .fetch_all(&state.pool)
            .await
            .map_err(db_err)?;

    let recent_events: Vec<CalendarEvent> =
        sqlx::query_as(r#"SELECT * FROM calendar_events ORDER BY "createdAt" DESC LIMIT 5"#)
            .fetch_all(&state.pool)
            .await
            .map_err(db_err)?;

    let owner_ids: Vec<i32> = recent_items
        .iter()
        .map(|item| item.user_id)
        .chain(recent_events.iter().map(|event| event.user_id))
        .collect();
    let owners = fetch_owners(&state.pool, &owner_ids).await?;

    let items_json: Vec<Value> = recent_items
        .iter()
        .map(|item| wardrobe_json(item, &owners, false))
        .collect();
    let events_json: Vec<Value> = recent_events
        .iter()
        .map(|event| event_json(event, &owners, false))
        .collect();

    Ok(Json(json!({
        "totalUsers": total_users,
        "totalWardrobeItems": total_items,
        "totalEvents": total_events,
        "recentUsers": recent_users,
        "recentItems": items_json,
        "recentEvents": events_json,
    })))
}

/// GET /admin/users?search=&page=&limit=
async fn list_users(
    _admin: AdminContext,
    State(state): State<AppState>,
    Query(query): Query<PageQuery>,
) -> AppResult<Json<Value>> {
    let (page, limit, offset) = pagination(&query);
    let search = query.search.as_deref().filter(|value| !value.is_empty());

    let rows: Vec<AdminUserRow> = sqlx::query_as(
        r#"
        SELECT u.id,
               u."firstName" AS "firstName",
               u."lastName"  AS "lastName",
               u.email,
               u.phone,
               u."useCelsius" AS "useCelsius",
               u."darkMode"   AS "darkMode",
               u."createdAt"  AS "createdAt",
               u."updatedAt"  AS "updatedAt",
               (SELECT COUNT(*)::bigint FROM wardrobes w WHERE w."userId" = u.id) AS "wardrobeCount",
               (SELECT COUNT(*)::bigint FROM calendar_events c WHERE c."userId" = u.id) AS "eventCount",
               (SELECT COUNT(*)::bigint FROM devices d WHERE d."userId" = u.id) AS "deviceCount"
        FROM users u
        WHERE ($1::text IS NULL
               OR u."firstName" ILIKE '%' || $1 || '%'
               OR u."lastName"  ILIKE '%' || $1 || '%'
               OR u.email       ILIKE '%' || $1 || '%')
        ORDER BY u."createdAt" DESC
        LIMIT $2 OFFSET $3
        "#,
    )
    .bind(search)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    let total: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*)::bigint FROM users u
        WHERE ($1::text IS NULL
               OR u."firstName" ILIKE '%' || $1 || '%'
               OR u."lastName"  ILIKE '%' || $1 || '%'
               OR u.email       ILIKE '%' || $1 || '%')
        "#,
    )
    .bind(search)
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    let users: Vec<AdminUserView> = rows.into_iter().map(AdminUserRow::into_view).collect();

    Ok(Json(json!({
        "users": users,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages(total, limit),
    })))
}

/// GET /admin/users/:id
async fn user_detail(
    _admin: AdminContext,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Value>> {
    let user: Option<User> = sqlx::query_as("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    let Some(user) = user else {
        return Err(AppError::NotFound("User not found".to_string()));
    };

    let wardrobes: Vec<Wardrobe> =
        sqlx::query_as(r#"SELECT * FROM wardrobes WHERE "userId" = $1 ORDER BY date_added DESC"#)
            .bind(id)
            .fetch_all(&state.pool)
            .await
            .map_err(db_err)?;

    let calendar_events: Vec<CalendarEvent> = sqlx::query_as(
        r#"SELECT * FROM calendar_events WHERE "userId" = $1 ORDER BY "dateKey" DESC"#,
    )
    .bind(id)
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    let devices: Vec<Device> = sqlx::query_as(r#"SELECT * FROM devices WHERE "userId" = $1"#)
        .bind(id)
        .fetch_all(&state.pool)
        .await
        .map_err(db_err)?;

    let mut value = to_value(UserPublic::from(user))?;
    value["wardrobes"] = to_value(wardrobes)?;
    value["calendarEvents"] = to_value(calendar_events)?;
    value["devices"] = to_value(devices)?;

    Ok(Json(value))
}

/// DELETE /admin/users/:id — CEO only.
async fn delete_user(
    admin: AdminContext,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Value>> {
    ensure_ceo(&admin)?;

    let exists: Option<(i32,)> = sqlx::query_as("SELECT id FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    if exists.is_none() {
        return Err(AppError::NotFound("User not found".to_string()));
    }

    sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(db_err)?;

    Ok(Json(json!({ "success": true, "message": "User deleted" })))
}

/// GET /admin/wardrobe?search=&page=&limit=
async fn list_wardrobe(
    _admin: AdminContext,
    State(state): State<AppState>,
    Query(query): Query<PageQuery>,
) -> AppResult<Json<Value>> {
    let (page, limit, offset) = pagination(&query);
    let search = query.search.as_deref().filter(|value| !value.is_empty());

    let items: Vec<Wardrobe> = sqlx::query_as(
        r#"
        SELECT * FROM wardrobes
        WHERE ($1::text IS NULL
               OR apparel_name ILIKE '%' || $1 || '%'
               OR type         ILIKE '%' || $1 || '%'
               OR material     ILIKE '%' || $1 || '%'
               OR color        ILIKE '%' || $1 || '%')
        ORDER BY date_added DESC
        LIMIT $2 OFFSET $3
        "#,
    )
    .bind(search)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    let total: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*)::bigint FROM wardrobes
        WHERE ($1::text IS NULL
               OR apparel_name ILIKE '%' || $1 || '%'
               OR type         ILIKE '%' || $1 || '%'
               OR material     ILIKE '%' || $1 || '%'
               OR color        ILIKE '%' || $1 || '%')
        "#,
    )
    .bind(search)
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    let owner_ids: Vec<i32> = items.iter().map(|item| item.user_id).collect();
    let owners = fetch_owners(&state.pool, &owner_ids).await?;
    let items: Vec<Value> = items
        .iter()
        .map(|item| wardrobe_json(item, &owners, true))
        .collect();

    Ok(Json(json!({
        "items": items,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages(total, limit),
    })))
}

/// GET /admin/wardrobe/stats
async fn wardrobe_stats(
    _admin: AdminContext,
    State(state): State<AppState>,
) -> AppResult<Json<Value>> {
    let total_items: i64 = sqlx::query_scalar("SELECT COUNT(*)::bigint FROM wardrobes")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;

    let by_type = group_counts(&state.pool, WardrobeGroupColumn::Type).await?;
    let by_material = group_counts(&state.pool, WardrobeGroupColumn::Material).await?;
    let by_color = group_counts(&state.pool, WardrobeGroupColumn::Color).await?;
    let by_season = group_counts(&state.pool, WardrobeGroupColumn::Season).await?;

    Ok(Json(json!({
        "totalItems": total_items,
        "byType": by_type_to_json("type", by_type),
        "byMaterial": by_type_to_json("material", by_material),
        "byColor": by_type_to_json("color", by_color),
        "bySeason": by_type_to_json("season", by_season),
    })))
}

/// GET /admin/events?search=&page=&limit=
async fn list_events(
    _admin: AdminContext,
    State(state): State<AppState>,
    Query(query): Query<PageQuery>,
) -> AppResult<Json<Value>> {
    let (page, limit, offset) = pagination(&query);
    let search = query.search.as_deref().filter(|value| !value.is_empty());

    let events: Vec<CalendarEvent> = sqlx::query_as(
        r#"
        SELECT * FROM calendar_events
        WHERE ($1::text IS NULL
               OR title ILIKE '%' || $1 || '%'
               OR type  ILIKE '%' || $1 || '%')
        ORDER BY "dateKey" DESC
        LIMIT $2 OFFSET $3
        "#,
    )
    .bind(search)
    .bind(limit)
    .bind(offset)
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    let total: i64 = sqlx::query_scalar(
        r#"
        SELECT COUNT(*)::bigint FROM calendar_events
        WHERE ($1::text IS NULL
               OR title ILIKE '%' || $1 || '%'
               OR type  ILIKE '%' || $1 || '%')
        "#,
    )
    .bind(search)
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    let owner_ids: Vec<i32> = events.iter().map(|event| event.user_id).collect();
    let owners = fetch_owners(&state.pool, &owner_ids).await?;
    let events: Vec<Value> = events
        .iter()
        .map(|event| event_json(event, &owners, true))
        .collect();

    Ok(Json(json!({
        "events": events,
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": total_pages(total, limit),
    })))
}

/// GET /admin/events/stats
async fn event_stats(
    _admin: AdminContext,
    State(state): State<AppState>,
) -> AppResult<Json<Value>> {
    let total_events: i64 = sqlx::query_scalar("SELECT COUNT(*)::bigint FROM calendar_events")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;

    let unique_users: i64 =
        sqlx::query_scalar(r#"SELECT COUNT(DISTINCT "userId")::bigint FROM calendar_events"#)
            .fetch_one(&state.pool)
            .await
            .map_err(db_err)?;

    let by_type = event_type_counts(&state.pool).await?;

    Ok(Json(json!({
        "totalEvents": total_events,
        "uniqueUsers": unique_users,
        "byType": by_type_to_json("type", by_type),
    })))
}

/// DELETE /admin/wardrobe/:id — CEO only.
async fn delete_wardrobe_item(
    admin: AdminContext,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Value>> {
    ensure_ceo(&admin)?;

    let exists: Option<(i32,)> = sqlx::query_as("SELECT id FROM wardrobes WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    if exists.is_none() {
        return Err(AppError::NotFound("Wardrobe item not found".to_string()));
    }

    sqlx::query("DELETE FROM wardrobes WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(db_err)?;

    Ok(Json(json!({ "success": true, "message": "Item deleted" })))
}

/// DELETE /admin/events/:id — CEO only.
async fn delete_event(
    admin: AdminContext,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Value>> {
    ensure_ceo(&admin)?;

    let exists: Option<(i32,)> = sqlx::query_as("SELECT id FROM calendar_events WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    if exists.is_none() {
        return Err(AppError::NotFound("Event not found".to_string()));
    }

    sqlx::query("DELETE FROM calendar_events WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(db_err)?;

    Ok(Json(json!({ "success": true, "message": "Event deleted" })))
}

/// DELETE /admin/account
async fn delete_account(
    admin: AdminContext,
    State(state): State<AppState>,
) -> AppResult<Json<Value>> {
    let existing: Option<Admin> = sqlx::query_as("SELECT * FROM admins WHERE id = $1")
        .bind(admin.id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    let Some(existing) = existing else {
        return Err(AppError::NotFound("Admin not found".to_string()));
    };

    if existing.role == AdminRole::Ceo {
        let ceo_count: i64 =
            sqlx::query_scalar(r#"SELECT COUNT(*)::bigint FROM admins WHERE role = 'CEO'"#)
                .fetch_one(&state.pool)
                .await
                .map_err(db_err)?;

        if ceo_count <= 1 {
            return Err(AppError::Forbidden(
                "Cannot delete the only CEO account. Assign another CEO first.".to_string(),
            ));
        }
    }

    sqlx::query("DELETE FROM admins WHERE id = $1")
        .bind(admin.id)
        .execute(&state.pool)
        .await
        .map_err(db_err)?;

    Ok(Json(
        json!({ "success": true, "message": "Admin account deleted" }),
    ))
}

/// PATCH /admin/settings
async fn update_settings(
    admin: AdminContext,
    State(state): State<AppState>,
    Json(body): Json<SettingsBody>,
) -> AppResult<Json<AdminPublic>> {
    let existing: Option<Admin> = sqlx::query_as("SELECT * FROM admins WHERE id = $1")
        .bind(admin.id)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    if existing.is_none() {
        return Err(AppError::NotFound("Admin not found".to_string()));
    }

    if body.role == Some(AdminRole::Ceo) {
        let other_ceo: Option<(i32,)> =
            sqlx::query_as(r#"SELECT id FROM admins WHERE role = 'CEO' AND id <> $1 LIMIT 1"#)
                .bind(admin.id)
                .fetch_optional(&state.pool)
                .await
                .map_err(db_err)?;

        if other_ceo.is_some() {
            return Err(AppError::Forbidden(
                "Only one CEO allowed. Demote the current CEO first.".to_string(),
            ));
        }
    }

    let updated: Admin = sqlx::query_as(
        r#"
        UPDATE admins
        SET "darkMode"  = COALESCE($2, "darkMode"),
            role        = COALESCE($3::"AdminRole", role),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        "#,
    )
    .bind(admin.id)
    .bind(body.dark_mode)
    .bind(body.role.map(|role| role.as_str()))
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    Ok(Json(AdminPublic::from(updated)))
}

fn ensure_ceo(admin: &AdminContext) -> AppResult<()> {
    if admin.role == AdminRole::Ceo {
        Ok(())
    } else {
        Err(AppError::Forbidden(
            "Only CEO can delete resources".to_string(),
        ))
    }
}

fn pagination(query: &PageQuery) -> (i64, i64, i64) {
    let page = query.page.filter(|value| *value > 0).unwrap_or(1);
    let limit = query.limit.filter(|value| *value > 0).unwrap_or(20);
    (page, limit, (page - 1) * limit)
}

fn total_pages(total: i64, limit: i64) -> i64 {
    if total == 0 {
        0
    } else {
        (total + limit - 1) / limit
    }
}

async fn fetch_owners(pool: &PgPool, ids: &[i32]) -> AppResult<HashMap<i32, Owner>> {
    if ids.is_empty() {
        return Ok(HashMap::new());
    }

    let mut unique = ids.to_vec();
    unique.sort_unstable();
    unique.dedup();

    let owners: Vec<Owner> = sqlx::query_as(
        r#"SELECT id, "firstName", "lastName", email FROM users WHERE id = ANY($1)"#,
    )
    .bind(unique.as_slice())
    .fetch_all(pool)
    .await
    .map_err(db_err)?;

    Ok(owners.into_iter().map(|owner| (owner.id, owner)).collect())
}

async fn group_counts(pool: &PgPool, column: WardrobeGroupColumn) -> AppResult<Vec<(String, i64)>> {
    // Static SQL per column keeps the query a compile-time literal (no injection surface).
    let rows = match column {
        WardrobeGroupColumn::Type => {
            sqlx::query_as(
                "SELECT type, COUNT(*)::bigint FROM wardrobes GROUP BY type ORDER BY 2 DESC",
            )
            .fetch_all(pool)
            .await
        }
        WardrobeGroupColumn::Material => sqlx::query_as(
            "SELECT material, COUNT(*)::bigint FROM wardrobes GROUP BY material ORDER BY 2 DESC",
        )
        .fetch_all(pool)
        .await,
        WardrobeGroupColumn::Color => {
            sqlx::query_as(
                "SELECT color, COUNT(*)::bigint FROM wardrobes GROUP BY color ORDER BY 2 DESC",
            )
            .fetch_all(pool)
            .await
        }
        WardrobeGroupColumn::Season => {
            sqlx::query_as(
                "SELECT season, COUNT(*)::bigint FROM wardrobes GROUP BY season ORDER BY 2 DESC",
            )
            .fetch_all(pool)
            .await
        }
    };

    rows.map_err(db_err)
}

async fn event_type_counts(pool: &PgPool) -> AppResult<Vec<(String, i64)>> {
    sqlx::query_as(
        r#"SELECT type, COUNT(*)::bigint FROM calendar_events GROUP BY type ORDER BY 2 DESC"#,
    )
    .fetch_all(pool)
    .await
    .map_err(db_err)
}

#[derive(Debug, Clone, Copy)]
enum WardrobeGroupColumn {
    Type,
    Material,
    Color,
    Season,
}

fn by_type_to_json(field: &str, rows: Vec<(String, i64)>) -> Vec<Value> {
    rows.into_iter()
        .map(|(label, count)| json!({ (field): label, "_count": count }))
        .collect()
}

fn owner_json(owner: &Owner, with_email: bool) -> Value {
    if with_email {
        json!({
            "id": owner.id,
            "firstName": owner.first_name,
            "lastName": owner.last_name,
            "email": owner.email,
        })
    } else {
        json!({
            "id": owner.id,
            "firstName": owner.first_name,
            "lastName": owner.last_name,
        })
    }
}

fn wardrobe_json(item: &Wardrobe, owners: &HashMap<i32, Owner>, with_email: bool) -> Value {
    let mut value = to_value(item).unwrap_or(Value::Null);
    if let Some(owner) = owners.get(&item.user_id) {
        value["user"] = owner_json(owner, with_email);
    }
    value
}

fn event_json(event: &CalendarEvent, owners: &HashMap<i32, Owner>, with_email: bool) -> Value {
    let mut value = to_value(event).unwrap_or(Value::Null);
    if let Some(owner) = owners.get(&event.user_id) {
        value["user"] = owner_json(owner, with_email);
    }
    value
}

fn to_value<T: Serialize>(value: T) -> AppResult<Value> {
    serde_json::to_value(value).map_err(|err| AppError::Internal(err.into()))
}

fn db_err(err: sqlx::Error) -> AppError {
    AppError::Internal(err.into())
}
