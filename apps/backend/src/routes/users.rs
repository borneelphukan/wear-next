use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    routing::{get, post},
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    auth::{
        jwt::{self, Claims},
        password,
    },
    error::{AppError, AppResult},
    models::{User, UserPublic},
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/users/register", post(register))
        .route("/users/login", post(login))
        .route("/users/logout", post(logout))
        .route("/users/find/by-email", get(find_by_email))
        .route("/users/{id}", get(get_profile).delete(delete_account))
        .route("/users/{id}/preferences", post(update_preferences))
        .route("/users/{id}/profile", post(update_profile))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct RegisterBody {
    email: String,
    password: String,
    #[serde(default)]
    first_name: Option<String>,
    #[serde(default)]
    last_name: Option<String>,
    #[serde(default)]
    phone: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct LoginBody {
    email: String,
    password: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct PreferencesBody {
    #[serde(default)]
    use_celsius: Option<bool>,
    #[serde(default)]
    dark_mode: Option<bool>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProfileBody {
    #[serde(default)]
    first_name: Option<String>,
    #[serde(default)]
    last_name: Option<String>,
    #[serde(default)]
    email: Option<String>,
    #[serde(default)]
    phone: Option<String>,
}

#[derive(Debug, Deserialize)]
struct DeleteBody {
    #[serde(default)]
    password: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EmailQuery {
    email: Option<String>,
}

/// POST /users/register — creates the user and returns `{ user, accessToken }`.
async fn register(
    State(state): State<AppState>,
    Json(body): Json<RegisterBody>,
) -> AppResult<(StatusCode, Json<Value>)> {
    let existing: Option<(i32,)> = sqlx::query_as("SELECT id FROM users WHERE email = $1")
        .bind(&body.email)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    if existing.is_some() {
        return Err(AppError::Conflict(
            "User with this email already exists".to_string(),
        ));
    }

    let hashed = password::hash(&body.password).map_err(AppError::Internal)?;

    let user: User = sqlx::query_as(
        r#"
        INSERT INTO users (email, password, "firstName", "lastName", phone, "updatedAt")
        VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
        RETURNING *
        "#,
    )
    .bind(&body.email)
    .bind(&hashed)
    .bind(body.first_name.unwrap_or_default())
    .bind(body.last_name.unwrap_or_default())
    .bind(body.phone.unwrap_or_default())
    .fetch_one(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    let token = sign_user_token(&user, &state)?;

    Ok((
        StatusCode::CREATED,
        Json(json!({ "user": UserPublic::from(user), "accessToken": token })),
    ))
}

/// POST /users/login
async fn login(
    State(state): State<AppState>,
    Json(body): Json<LoginBody>,
) -> AppResult<Json<Value>> {
    let user: Option<User> = sqlx::query_as("SELECT * FROM users WHERE email = $1")
        .bind(&body.email)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    let Some(user) = user else {
        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    };

    if !password::verify(&body.password, &user.password) {
        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    }

    let token = sign_user_token(&user, &state)?;

    Ok(Json(
        json!({ "user": UserPublic::from(user), "accessToken": token }),
    ))
}

/// POST /users/logout — stateless; mirrors the Nest response.
async fn logout() -> Json<Value> {
    Json(json!({ "success": true, "message": "Logged out successfully" }))
}

/// GET /users/find/by-email?email=...
async fn find_by_email(
    State(state): State<AppState>,
    Query(query): Query<EmailQuery>,
) -> AppResult<Json<UserPublic>> {
    let email = query
        .email
        .map(|value| value.trim().to_lowercase())
        .unwrap_or_default();

    let user: Option<User> = sqlx::query_as("SELECT * FROM users WHERE email = $1")
        .bind(email)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    user.map(|user| Json(UserPublic::from(user)))
        .ok_or_else(|| AppError::Unauthorized("User not found".to_string()))
}

/// GET /users/:id
async fn get_profile(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> AppResult<Json<UserPublic>> {
    let user: Option<User> = sqlx::query_as("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    user.map(|user| Json(UserPublic::from(user)))
        .ok_or_else(|| AppError::Unauthorized("User not found".to_string()))
}

/// POST /users/:id/preferences
async fn update_preferences(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Json(body): Json<PreferencesBody>,
) -> AppResult<Json<UserPublic>> {
    let updated: Option<User> = sqlx::query_as(
        r#"
        UPDATE users
        SET "useCelsius" = COALESCE($2, "useCelsius"),
            "darkMode"   = COALESCE($3, "darkMode"),
            "updatedAt"  = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(body.use_celsius)
    .bind(body.dark_mode)
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    updated
        .map(|user| Json(UserPublic::from(user)))
        .ok_or_else(|| AppError::Unauthorized("User not found".to_string()))
}

/// POST /users/:id/profile
async fn update_profile(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Json(body): Json<ProfileBody>,
) -> AppResult<Json<UserPublic>> {
    let existing: Option<User> = sqlx::query_as("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    let Some(existing) = existing else {
        return Err(AppError::Unauthorized("User not found".to_string()));
    };

    // If the email is changing, verify it isn't already taken.
    if let Some(email) = body.email.as_deref() {
        if email != existing.email.as_str() {
            let conflict: Option<(i32,)> = sqlx::query_as("SELECT id FROM users WHERE email = $1")
                .bind(email)
                .fetch_optional(&state.pool)
                .await
                .map_err(|err| AppError::Internal(err.into()))?;

            if conflict.is_some() {
                return Err(AppError::Conflict(
                    "Email address is already in use".to_string(),
                ));
            }
        }
    }

    let updated: Option<User> = sqlx::query_as(
        r#"
        UPDATE users
        SET "firstName" = COALESCE($2, "firstName"),
            "lastName"  = COALESCE($3, "lastName"),
            email       = COALESCE($4, email),
            phone       = COALESCE($5, phone),
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE id = $1
        RETURNING *
        "#,
    )
    .bind(id)
    .bind(body.first_name.as_deref().unwrap_or("").to_string())
    .bind(body.last_name.as_deref().unwrap_or("").to_string())
    .bind(body.email.as_deref().unwrap_or("").to_string())
    .bind(body.phone.as_deref().unwrap_or("").to_string())
    .fetch_optional(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    updated
        .map(|user| Json(UserPublic::from(user)))
        .ok_or_else(|| AppError::Unauthorized("User not found".to_string()))
}

fn sign_user_token(user: &User, state: &AppState) -> AppResult<String> {
    jwt::sign(
        &Claims::user(user.id, user.email.clone()),
        &state.config.jwt_secret,
    )
    .map_err(AppError::Internal)
}

/// DELETE /users/:id — requires the account password in the body.
async fn delete_account(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Json(body): Json<DeleteBody>,
) -> AppResult<Json<Value>> {
    let Some(password_plain) = body.password.filter(|value| !value.is_empty()) else {
        return Err(AppError::Unauthorized(
            "Password is required to delete your account".to_string(),
        ));
    };

    let user: Option<User> = sqlx::query_as("SELECT * FROM users WHERE id = $1")
        .bind(id)
        .fetch_optional(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    let Some(user) = user else {
        return Err(AppError::Unauthorized("User not found".to_string()));
    };

    if !password::verify(&password_plain, &user.password) {
        return Err(AppError::Unauthorized("Incorrect password".to_string()));
    }

    sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(id)
        .execute(&state.pool)
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    Ok(Json(json!({ "success": true, "message": "Account deleted successfully" })))
}