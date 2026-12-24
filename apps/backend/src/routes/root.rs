use axum::{routing::get, Router};

use crate::state::AppState;

pub fn router() -> Router<AppState> {
    Router::new().route("/", get(index))
}

/// Mirrors `AppService.getHello()` in the Nest backend.
async fn index() -> &'static str {
    "Welcome to WearNext API!"
}
