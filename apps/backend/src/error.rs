use axum::{
    http::StatusCode,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;
use anyhow::Error as AnyhowError;

/// Application error type that renders the same JSON envelope the Nest backend
/// produces, so `apps/admin` (`data.message`) and `apps/mobile` keep working.
#[allow(dead_code)] // variants are used by feature modules added in later steps
#[derive(Debug)]
pub enum AppError {
    BadRequest(String),
    Unauthorized(String),
    Forbidden(String),
    NotFound(String),
    Conflict(String),
    Internal(AnyhowError),
    DbError(String),
}

impl std::fmt::Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            AppError::BadRequest(msg) => write!(f, "Bad Request: {msg}"),
            AppError::Unauthorized(msg) => write!(f, "Unauthorized: {msg}"),
            AppError::Forbidden(msg) => write!(f, "Forbidden: {msg}"),
            AppError::NotFound(msg) => write!(f, "Not Found: {msg}"),
            AppError::Conflict(msg) => write!(f, "Conflict: {msg}"),
            AppError::Internal(err) => write!(f, "Internal error: {err}"),
            AppError::DbError(msg) => write!(f, "Database error: {msg}"),
        }
    }
}

impl AppError {
    fn status(&self) -> StatusCode {
        match self {
            AppError::BadRequest(_) => StatusCode::BAD_REQUEST,
            AppError::Unauthorized(_) => StatusCode::UNAUTHORIZED,
            AppError::Forbidden(_) => StatusCode::FORBIDDEN,
            AppError::NotFound(_) => StatusCode::NOT_FOUND,
            AppError::Conflict(_) => StatusCode::CONFLICT,
            AppError::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
            AppError::DbError(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }

    /// Nest's built-in HTTP exceptions include an `error` label alongside the
    /// message. Uncaught internal errors omit it (matching `{statusCode,message}`).
    fn error_label(&self) -> Option<&'static str> {
        match self {
            AppError::BadRequest(_) => Some("Bad Request"),
            AppError::Unauthorized(_) => Some("Unauthorized"),
            AppError::Forbidden(_) => Some("Forbidden"),
            AppError::NotFound(_) => Some("Not Found"),
            AppError::Conflict(_) => Some("Conflict"),
            AppError::Internal(_) => None,
            AppError::DbError(_) => None,
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let status = self.status();
        let error = self.error_label();

        let message = match &self {
            // Never leak internal error details to clients; log them instead.
            AppError::Internal(err) => {
                tracing::error!(error = %err, "internal server error");
                "Internal server error".to_string()
            }
            other => other.to_string(),
        };

        let mut body = json!({
            "statusCode": status.as_u16(),
            "message": message,
        });
        if let Some(error) = error {
            body["error"] = json!(error);
        }

        (status, Json(body)).into_response()
    }
}

/// Convenience alias for handler return types.
pub type AppResult<T> = Result<T, AppError>;