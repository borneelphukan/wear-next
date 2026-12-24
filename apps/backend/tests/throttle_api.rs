//! Tests for the throttling middleware (Nest `ThrottlerGuard` parity).
//! Skipped unless `RUN_DB_TESTS=1`.

use std::net::SocketAddr;

use axum::{
    body::Body,
    extract::ConnectInfo,
    http::{header, HeaderMap, Request, StatusCode},
    Router,
};
use backend::{config::Config, db, routes, state::AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

async fn test_state() -> Option<AppState> {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping throttle test; set RUN_DB_TESTS=1 to run");
        return None;
    }
    dotenvy::dotenv().ok();
    let config = Config::from_env().expect("config");
    let pool = db::connect(&config.database_url).await.expect("connect");
    Some(AppState::new(config, pool))
}

fn request(method: &str, uri: &str, ip: [u8; 4], port: u16, body: Option<Value>) -> Request<Body> {
    let mut builder = Request::builder().method(method).uri(uri);
    let body = match body {
        Some(value) => {
            builder = builder.header(header::CONTENT_TYPE, "application/json");
            Body::from(value.to_string())
        }
        None => Body::empty(),
    };
    let mut request = builder.body(body).unwrap();
    request
        .extensions_mut()
        .insert(ConnectInfo(SocketAddr::from((ip, port))));
    request
}

async fn send(app: &Router, req: Request<Body>) -> (StatusCode, HeaderMap, Value) {
    let response = Router::clone(app).oneshot(req).await.expect("router call");
    let status = response.status();
    let headers = response.headers().clone();
    let bytes = response
        .into_body()
        .collect()
        .await
        .expect("read body")
        .to_bytes();
    let value = if bytes.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&bytes).unwrap_or(Value::Null)
    };
    (status, headers, value)
}

#[tokio::test]
async fn throttle_limits_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let app = routes::router(state);

    // --- global default: 10 per minute per handler+IP ---
    for attempt in 1..=10 {
        let (status, _, body) = send(&app, request("GET", "/", [127, 0, 0, 1], 1000, None)).await;
        assert_eq!(status, StatusCode::OK, "attempt {attempt}: {body}");
    }
    let (status, headers, body) = send(&app, request("GET", "/", [127, 0, 0, 1], 1000, None)).await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "body: {body}");
    assert_eq!(body["statusCode"], 429);
    assert_eq!(body["message"], "ThrottlerException: Too Many Requests");
    let retry_after = headers
        .get(header::RETRY_AFTER)
        .and_then(|value| value.to_str().ok())
        .expect("retry-after header");
    let retry_after: u64 = retry_after.parse().expect("numeric retry-after");
    assert!((1..=60).contains(&retry_after), "retry-after {retry_after}");

    // A different IP has its own bucket.
    let (status, _, body) = send(&app, request("GET", "/", [127, 0, 0, 2], 1000, None)).await;
    assert_eq!(status, StatusCode::OK, "other ip: {body}");

    // --- admin/auth override: 5 per minute ---
    let login = json!({ "email": "nobody@test.local", "password": "x" });
    for attempt in 1..=5 {
        let (status, _, body) = send(
            &app,
            request(
                "POST",
                "/admin/auth/login",
                [127, 0, 0, 3],
                1000,
                Some(login.clone()),
            ),
        )
        .await;
        assert_eq!(
            status,
            StatusCode::UNAUTHORIZED,
            "attempt {attempt}: {body}"
        );
    }
    let (status, _, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/login",
            [127, 0, 0, 3],
            1000,
            Some(login.clone()),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "body: {body}");

    // A different admin/auth handler has its own bucket (Nest keys per handler),
    // so /admin/auth/register starts fresh. Use the seeded email to avoid writes.
    let (status, _, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/register",
            [127, 0, 0, 3],
            1000,
            Some(json!({ "email": "admin@wearnext.com", "password": "x" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "register: {body}");

    // --- admin override: 30 per minute ---
    for attempt in 1..=30 {
        let (status, _, body) = send(
            &app,
            request("GET", "/admin/dashboard/stats", [127, 0, 0, 4], 1000, None),
        )
        .await;
        assert_eq!(
            status,
            StatusCode::UNAUTHORIZED,
            "attempt {attempt}: {body}"
        );
    }
    let (status, _, body) = send(
        &app,
        request("GET", "/admin/dashboard/stats", [127, 0, 0, 4], 1000, None),
    )
    .await;
    assert_eq!(status, StatusCode::TOO_MANY_REQUESTS, "body: {body}");
}
