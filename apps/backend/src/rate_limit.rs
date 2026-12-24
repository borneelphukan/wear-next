use std::{
    collections::HashMap,
    net::SocketAddr,
    sync::Mutex,
    time::{Duration, Instant},
};

use axum::{
    extract::{ConnectInfo, MatchedPath, State},
    http::{header, HeaderValue, Request, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
    Json,
};
use serde_json::json;

use crate::state::AppState;

/// Window length shared by every throttle group, matching Nest's `ttl: 60000`.
pub const WINDOW: Duration = Duration::from_secs(60);

/// Global default: 10 requests per window.
pub const DEFAULT_LIMIT: u32 = 10;
/// `@Throttle({ default: { limit: 5 } })` on `AdminAuthController`.
pub const ADMIN_AUTH_LIMIT: u32 = 5;
/// `@Throttle({ default: { limit: 30 } })` on `AdminController`.
pub const ADMIN_LIMIT: u32 = 30;

#[derive(Debug)]
struct Window {
    start: Instant,
    count: u32,
}

/// Fixed-window, per-tracker counter. Nest's throttler keys buckets by handler,
/// so a request's tracked key includes the matched route.
#[derive(Debug, Default)]
pub struct RateLimiter {
    windows: Mutex<HashMap<String, Window>>,
}

impl RateLimiter {
    /// Record a hit. Returns `None` when allowed, or the number of seconds until
    /// the window resets when the limit is exceeded.
    pub fn check(&self, key: String, limit: u32) -> Option<u64> {
        let now = Instant::now();
        let mut windows = self.windows.lock().expect("rate limiter poisoned");

        // Opportunistically drop expired windows so the map cannot grow forever.
        windows.retain(|_, window| now.duration_since(window.start) < WINDOW);

        let window = windows.entry(key).or_insert_with(|| Window {
            start: now,
            count: 0,
        });

        if now.duration_since(window.start) >= WINDOW {
            window.start = now;
            window.count = 0;
        }

        window.count += 1;
        if window.count > limit {
            let elapsed = now.duration_since(window.start);
            let remaining = WINDOW.saturating_sub(elapsed).as_millis();
            // Round up so the first rejection reports the full 60s, like Nest.
            let seconds = remaining.div_ceil(1000).max(1) as u64;
            Some(seconds)
        } else {
            None
        }
    }
}

fn limit_for_path(path: &str) -> u32 {
    if path.starts_with("/admin/auth") {
        ADMIN_AUTH_LIMIT
    } else if path.starts_with("/admin") {
        ADMIN_LIMIT
    } else {
        DEFAULT_LIMIT
    }
}

/// Middleware mirroring `ThrottlerGuard`. Requests arriving without connection
/// info (e.g. in-process `oneshot` tests) are not throttled.
pub async fn throttle(
    State(state): State<AppState>,
    request: Request<axum::body::Body>,
    next: Next,
) -> Response {
    let Some(ConnectInfo(addr)) = request
        .extensions()
        .get::<ConnectInfo<SocketAddr>>()
        .copied()
    else {
        return next.run(request).await;
    };

    let path = request
        .extensions()
        .get::<MatchedPath>()
        .map(|matched| matched.as_str().to_string())
        .unwrap_or_else(|| request.uri().path().to_string());

    let limit = limit_for_path(&path);
    let key = format!("{}|{}|{}", addr.ip(), request.method(), path);

    match state.limiter.check(key, limit) {
        None => next.run(request).await,
        Some(retry_after) => {
            let mut response = (
                StatusCode::TOO_MANY_REQUESTS,
                Json(json!({
                    "statusCode": 429,
                    "message": "ThrottlerException: Too Many Requests",
                })),
            )
                .into_response();
            response.headers_mut().insert(
                header::RETRY_AFTER,
                HeaderValue::from_str(&retry_after.to_string())
                    .unwrap_or_else(|_| HeaderValue::from_static("60")),
            );
            response
        }
    }
}
