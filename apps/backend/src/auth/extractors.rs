use axum::extract::FromRequestParts;
use axum::http::header::AUTHORIZATION;
use axum::http::request::Parts;
use sqlx::FromRow;

use crate::auth::jwt;
use crate::error::AppError;
use crate::models::AdminRole;
use crate::state::AppState;

/// Authenticated user derived from a Bearer token, or from the `x-user-email`
/// header fallback used by the mobile app.
#[derive(Debug, Clone)]
pub struct AuthUser {
    pub sub: i32,
    pub email: String,
    pub role: Option<AdminRole>,
}

/// Authenticated admin; the backing `admins` row must exist. Used by admin
/// handlers to enforce CEO-only actions.
#[derive(Debug, Clone)]
pub struct AdminContext {
    pub id: i32,
    pub email: String,
    pub role: AdminRole,
}

#[derive(FromRow)]
struct UserLookup {
    id: i32,
    email: String,
}

#[derive(FromRow)]
struct AdminLookup {
    id: i32,
    email: String,
    role: AdminRole,
}

impl FromRequestParts<AppState> for AuthUser {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let token = bearer_token(&parts.headers);
        let had_token = token.is_some();

        // 1) A valid Bearer token wins.
        if let Some(token) = token {
            if let Some(claims) = jwt::verify(&token, &state.config.jwt_secret) {
                return Ok(Self {
                    sub: claims.sub,
                    email: claims.email,
                    role: claims.role,
                });
            }
        }

        // 2) Fallback: resolve the user by `x-user-email` (used by mobile).
        if let Some(email) = header_str(&parts.headers, "x-user-email") {
            let found =
                sqlx::query_as::<_, UserLookup>("SELECT id, email FROM users WHERE email = $1")
                    .bind(email)
                    .fetch_optional(&state.pool)
                    .await
                    .map_err(|err| AppError::Internal(err.into()))?;

            if let Some(user) = found {
                return Ok(Self {
                    sub: user.id,
                    email: user.email,
                    role: None,
                });
            }
        }

        Err(if had_token {
            AppError::Unauthorized("Invalid token".to_string())
        } else {
            AppError::Unauthorized("No token provided".to_string())
        })
    }
}

impl FromRequestParts<AppState> for AdminContext {
    type Rejection = AppError;

    async fn from_request_parts(
        parts: &mut Parts,
        state: &AppState,
    ) -> Result<Self, Self::Rejection> {
        let user = AuthUser::from_request_parts(parts, state).await?;

        let admin =
            sqlx::query_as::<_, AdminLookup>("SELECT id, email, role FROM admins WHERE id = $1")
                .bind(user.sub)
                .fetch_optional(&state.pool)
                .await
                .map_err(|err| AppError::Internal(err.into()))?;

        match admin {
            Some(admin) => Ok(Self {
                id: admin.id,
                email: admin.email,
                role: admin.role,
            }),
            None => Err(AppError::Forbidden("Admin access required".to_string())),
        }
    }
}

fn bearer_token(headers: &axum::http::HeaderMap) -> Option<String> {
    let value = headers.get(AUTHORIZATION)?.to_str().ok()?;
    let (scheme, token) = value.split_once(' ')?;

    if scheme == "Bearer" && !token.is_empty() {
        Some(token.to_string())
    } else {
        None
    }
}

fn header_str<'a>(headers: &'a axum::http::HeaderMap, name: &str) -> Option<&'a str> {
    headers.get(name)?.to_str().ok()
}
