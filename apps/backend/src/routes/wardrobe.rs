use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::get,
    Json, Router,
};
use serde::Deserialize;

use crate::{
    auth::extractors::AuthUser,
    error::{AppError, AppResult},
    models::Wardrobe,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/wardrobe", get(get_items).post(create_item))
        .route(
            "/wardrobe/{id}",
            get(get_item).put(update_item).delete(delete_item),
        )
}

#[derive(Debug, Deserialize)]
struct WardrobeQuery {
    search: Option<String>,
    #[serde(rename = "type")]
    item_type: Option<String>,
    material: Option<String>,
    color: Option<String>,
    season: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CreateWardrobeBody {
    apparel_name: String,
    #[serde(default)]
    photo: Option<String>,
    #[serde(rename = "type")]
    item_type: String,
    material: String,
    color: String,
    season: String,
    event: String,
}

#[derive(Debug, Deserialize)]
struct UpdateWardrobeBody {
    #[serde(default)]
    apparel_name: Option<String>,
    #[serde(default)]
    photo: Option<String>,
    #[serde(rename = "type", default)]
    item_type: Option<String>,
    #[serde(default)]
    material: Option<String>,
    #[serde(default)]
    color: Option<String>,
    #[serde(default)]
    season: Option<String>,
    #[serde(default)]
    event: Option<String>,
}

/// POST /wardrobe
async fn create_item(
    user: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<CreateWardrobeBody>,
) -> AppResult<(StatusCode, Json<Wardrobe>)> {
    let item: Wardrobe = sqlx::query_as(
        r#"
        INSERT INTO wardrobes ("userId", apparel_name, photo, type, material, color, season, event)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *
        "#,
    )
    .bind(user.sub)
    .bind(body.apparel_name)
    .bind(body.photo.unwrap_or_default())
    .bind(body.item_type)
    .bind(body.material)
    .bind(body.color)
    .bind(body.season)
    .bind(body.event)
    .fetch_one(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    Ok((StatusCode::CREATED, Json(item)))
}

/// GET /wardrobe?search=&type=&material=&color=&season=
async fn get_items(
    user: AuthUser,
    State(state): State<AppState>,
    Query(query): Query<WardrobeQuery>,
) -> AppResult<Json<Vec<Wardrobe>>> {
    // Empty strings are falsy in the Nest service, so treat them as absent.
    let search = query.search.as_deref().filter(|value| !value.is_empty());
    let item_type = query.item_type.as_deref().filter(|value| !value.is_empty());
    let material = query.material.as_deref().filter(|value| !value.is_empty());
    let color = query.color.as_deref().filter(|value| !value.is_empty());
    let season = query.season.as_deref().filter(|value| !value.is_empty());

    let items: Vec<Wardrobe> = sqlx::query_as(
        r#"
        SELECT *
        FROM wardrobes
        WHERE "userId" = $1
          AND ($2::text IS NULL OR apparel_name ILIKE '%' || $2 || '%')
          AND ($3::text IS NULL OR type = $3)
          AND ($4::text IS NULL OR material = $4)
          AND ($5::text IS NULL OR color = $5)
          AND ($6::text IS NULL OR season = $6)
        ORDER BY date_added DESC
        "#,
    )
    .bind(user.sub)
    .bind(search)
    .bind(item_type)
    .bind(material)
    .bind(color)
    .bind(season)
    .fetch_all(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    Ok(Json(items))
}

/// GET /wardrobe/:id
async fn get_item(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Wardrobe>> {
    let item: Option<Wardrobe> = sqlx::query_as(
        r#"SELECT * FROM wardrobes WHERE id = $1 AND "userId" = $2"#,
    )
    .bind(id)
    .bind(user.sub)
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    item.map(Json)
        .ok_or_else(|| AppError::NotFound("Item not found".to_string()))
}

/// PUT /wardrobe/:id
async fn update_item(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Json(body): Json<UpdateWardrobeBody>,
) -> AppResult<Json<Wardrobe>> {
    let updated: Option<Wardrobe> = sqlx::query_as(
        r#"
        UPDATE wardrobes
        SET apparel_name = COALESCE($3, apparel_name),
            photo        = COALESCE($4, photo),
            type         = COALESCE($5, type),
            material     = COALESCE($6, material),
            color        = COALESCE($7, color),
            season       = COALESCE($8, season),
            event        = COALESCE($9, event)
        WHERE id = $1 AND "userId" = $2
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(user.sub)
    .bind(body.apparel_name.as_deref().unwrap_or(""))
    .bind(body.photo.as_deref().unwrap_or(""))
    .bind(body.item_type.as_deref().unwrap_or(""))
    .bind(body.material.as_deref().unwrap_or(""))
    .bind(body.color.as_deref().unwrap_or(""))
    .bind(body.season.as_deref().unwrap_or(""))
    .bind(body.event.as_deref().unwrap_or(""))
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    updated
        .map(Json)
        .ok_or_else(|| AppError::NotFound("Item not found".to_string()))
}

/// DELETE /wardrobe/:id
async fn delete_item(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<Wardrobe>> {
    let deleted: Option<Wardrobe> = sqlx::query_as(
        r#"DELETE FROM wardrobes WHERE id = $1 AND "userId" = $2 RETURNING *"#,
    )
    .bind(id)
    .bind(user.sub)
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    deleted
        .map(Json)
        .ok_or_else(|| AppError::NotFound("Item not found".to_string()))
}