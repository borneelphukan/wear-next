use axum::{extract::Request, http::Method, middleware, Router};

use crate::{error::AppError, rate_limit, state::AppState};

pub mod admin;
pub mod admin_auth;
pub mod ai;
pub mod calendar_events;
pub mod root;
pub mod users;
pub mod wardrobe;

/// Build the application router.
pub fn router(state: AppState) -> Router {
    Router::new()
        .merge(root::router())
        .merge(users::router())
        .merge(wardrobe::router())
        .merge(calendar_events::router())
        .merge(admin_auth::router())
        .merge(admin::router())
        .merge(ai::router())
        .fallback(not_found)
        .layer(middleware::from_fn_with_state(
            state.clone(),
            rate_limit::throttle,
        ))
        .with_state(state)
}

async fn not_found(method: Method, request: Request) -> AppError {
    AppError::NotFound(format!("Cannot {method} {}", request.uri().path()))
}
