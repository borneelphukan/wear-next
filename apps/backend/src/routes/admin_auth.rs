use axum::{extract::State, http::StatusCode, routing::post, Json, Router};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::{
    auth::{
        jwt::{self, Claims},
        password,
    },
    error::{AppError, AppResult},
    models::{Admin, AdminPublic, AdminRole},
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/admin/auth/register", post(admin_register))
        .route("/admin/auth/login", post(admin_login))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AdminRegisterBody {
    email: String,
    password: String,
    #[serde(default)]
    first_name: Option<String>,
    #[serde(default)]
    last_name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct AdminLoginBody {
    email: String,
    password: String,
}

/// POST /admin/auth/register — the first admin becomes CEO; later ones are
/// PROJECT_MANAGER.
async fn admin_register(
    State(state): State<AppState>,
    Json(body): Json<AdminRegisterBody>,
) -> AppResult<(StatusCode, Json<Value>)> {
    let existing: Option<(i32,)> = sqlx::query_as("SELECT id FROM admins WHERE email = $1")
        .bind(&body.email)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    if existing.is_some() {
        return Err(AppError::Conflict(
            "Admin with this email already exists".to_string(),
        ));
    }

    let count: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM admins")
        .fetch_one(&state.pool)
        .await
        .map_err(db_err)?;

    let role = if count == 0 {
        AdminRole::Ceo
    } else {
        AdminRole::ProjectManager
    };

    let hashed = password::hash(&body.password).map_err(AppError::Internal)?;

    let admin: Admin = sqlx::query_as(
        r#"
        INSERT INTO admins (email, password, "firstName", "lastName", role, "createdAt", "updatedAt")
        VALUES ($1, $2, $3, $4, $5::"AdminRole", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
        "#,
    )
    .bind(&body.email)
    .bind(&hashed)
    .bind(body.first_name.unwrap_or_default())
    .bind(body.last_name.unwrap_or_default())
    .bind(role.as_str())
    .fetch_one(&state.pool)
    .await
    .map_err(db_err)?;

    let token = jwt::sign(
        &Claims::admin(admin.id, admin.email.clone(), admin.role),
        &state.config.jwt_secret,
    )
    .map_err(AppError::Internal)?;

    Ok((
        StatusCode::CREATED,
        Json(json!({ "user": AdminPublic::from(admin), "accessToken": token })),
    ))
}

/// POST /admin/auth/login
async fn admin_login(
    State(state): State<AppState>,
    Json(body): Json<AdminLoginBody>,
) -> AppResult<Json<Value>> {
    let admin: Option<Admin> = sqlx::query_as("SELECT * FROM admins WHERE email = $1")
        .bind(&body.email)
        .fetch_optional(&state.pool)
        .await
        .map_err(db_err)?;

    let Some(admin) = admin else {
        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    };

    if !password::verify(&body.password, &admin.password) {
        return Err(AppError::Unauthorized(
            "Invalid email or password".to_string(),
        ));
    }

    let token = jwt::sign(
        &Claims::admin(admin.id, admin.email.clone(), admin.role),
        &state.config.jwt_secret,
    )
    .map_err(AppError::Internal)?;

    Ok(Json(
        json!({ "user": AdminPublic::from(admin), "accessToken": token }),
    ))
}

fn db_err(err: sqlx::Error) -> AppError {
    AppError::Internal(err.into())
}
