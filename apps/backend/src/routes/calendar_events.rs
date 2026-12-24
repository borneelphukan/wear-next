use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, put},
    Json, Router,
};
use serde::Deserialize;

use crate::{
    auth::extractors::AuthUser,
    error::{AppError, AppResult},
    models::CalendarEvent,
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/calendar-events", get(get_events).post(create_event))
        .route(
            "/calendar-events/{id}",
            put(update_event).delete(delete_event),
        )
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CalendarQuery {
    date_key: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CreateEventBody {
    title: String,
    #[serde(rename = "type")]
    item_type: String,
    #[serde(default)]
    time: Option<String>,
    #[serde(default)]
    from: Option<String>,
    #[serde(default)]
    to: Option<String>,
    date_key: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct UpdateEventBody {
    #[serde(default)]
    title: Option<String>,
    #[serde(rename = "type", default)]
    item_type: Option<String>,
    #[serde(default)]
    time: Option<String>,
    #[serde(default)]
    from: Option<String>,
    #[serde(default)]
    to: Option<String>,
    #[serde(default)]
    date_key: Option<String>,
}

/// POST /calendar-events
async fn create_event(
    user: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<CreateEventBody>,
) -> AppResult<(StatusCode, Json<CalendarEvent>)> {
    let event: CalendarEvent = sqlx::query_as(
        r#"
        INSERT INTO calendar_events
            ("userId", title, type, time, "from", "to", "dateKey", "updatedAt")
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
        RETURNING *
        "#,
    )
    .bind(user.sub)
    .bind(body.title)
    .bind(body.item_type)
    .bind(body.time)
    .bind(body.from)
    .bind(body.to)
    .bind(body.date_key)
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    Ok((StatusCode::CREATED, Json(event)))
}

/// GET /calendar-events?dateKey=
async fn get_events(
    user: AuthUser,
    State(state): State<AppState>,
    Query(query): Query<CalendarQuery>,
) -> AppResult<Json<Vec<CalendarEvent>>> {
    // Empty strings are falsy in the Nest service, so treat them as absent.
    let date_key = query.date_key.as_deref().filter(|value| !value.is_empty());

    let events: Vec<CalendarEvent> = sqlx::query_as(
        r#"
        SELECT *
        FROM calendar_events
        WHERE "userId" = $1
          AND ($2::text IS NULL OR "dateKey" = $2)
        ORDER BY "from" ASC
        "#,
    )
    .bind(user.sub)
    .bind(date_key)
    .fetch_all(&state.pool)
    .await
    .map_err(db_err)?;

    Ok(Json(events))
}

/// PUT /calendar-events/:id
async fn update_event(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Json(body): Json<UpdateEventBody>,
) -> AppResult<Json<CalendarEvent>> {
    let updated: Option<CalendarEvent> = sqlx::query_as(
        r#"
        UPDATE calendar_events
        SET title       = COALESCE($3, title),
            type        = COALESCE($4, type),
            time        = COALESCE($5, time),
            "from"      = COALESCE($6, "from"),
            "to"        = COALESCE($7, "to"),
            "dateKey"   = COALESCE($8, "dateKey"),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = $1 AND "userId" = $2
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(user.sub)
    .bind(body.title)
    .bind(body.item_type)
    .bind(body.time)
    .bind(body.from)
    .bind(body.to)
    .bind(body.date_key)
    .fetch_optional(&state.pool)
    .await
    .map_err(db_err)?;

    updated
        .map(Json)
        .ok_or_else(|| AppError::NotFound("Event not found".to_string()))
}

/// DELETE /calendar-events/:id
async fn delete_event(
    user: AuthUser,
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<CalendarEvent>> {
    let deleted: Option<CalendarEvent> = sqlx::query_as(
        r#"DELETE FROM calendar_events WHERE id = $1 AND "userId" = $2 RETURNING *"#,
    )
    .bind(id)
    .bind(user.sub)
    .fetch_optional(&state.pool)
    .await
    .map_err(db_err)?;

    deleted
        .map(Json)
        .ok_or_else(|| AppError::NotFound("Event not found".to_string()))
}

fn db_err(err: sqlx::Error) -> AppError {
    AppError::Internal(err.into())
}
