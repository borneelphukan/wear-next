//! End-to-end tests for the `/users` routes against the live database.
//! Skipped unless `RUN_DB_TESTS=1`.

use axum::{
    body::Body,
    http::{header, Request, StatusCode},
    Router,
};
use backend::{config::Config, db, routes, state::AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

async fn test_state() -> Option<AppState> {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping users API test; set RUN_DB_TESTS=1 to run");
        return None;
    }
    dotenvy::dotenv().ok();
    let config = Config::from_env().expect("config");
    let pool = db::connect(&config.database_url).await.expect("connect");
    Some(AppState::new(config, pool))
}

fn unique_email(prefix: &str) -> String {
    format!(
        "{prefix}-{}@test.local",
        chrono::Utc::now().timestamp_nanos_opt().unwrap_or_default()
    )
}

fn request(method: &str, uri: &str, body: Option<Value>) -> Request<Body> {
    let builder = Request::builder().method(method).uri(uri);
    match body {
        Some(value) => builder
            .header(header::CONTENT_TYPE, "application/json")
            .body(Body::from(value.to_string()))
            .unwrap(),
        None => builder.body(Body::empty()).unwrap(),
    }
}

async fn send(app: &Router, req: Request<Body>) -> (StatusCode, Value) {
    let response = Router::clone(app).oneshot(req).await.expect("router call");
    let status = response.status();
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
    (status, value)
}

#[tokio::test]
async fn users_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let pool = state.pool.clone();
    let app = routes::router(state);

    let email = unique_email("users-flow");
    let password = "secret123";

    // --- register ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/users/register",
            Some(json!({
                "email": email,
                "password": password,
                "firstName": "Test",
                "lastName": "User"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register body: {body}");
    assert_eq!(body["user"]["email"], email);
    assert_eq!(body["user"]["firstName"], "Test");
    assert_eq!(body["user"]["lastName"], "User");
    // Nest stores "" for omitted optional fields.
    assert_eq!(body["user"]["phone"], "");
    assert_eq!(body["user"]["useCelsius"], true);
    assert!(body["user"].get("password").is_none(), "password leaked");
    assert!(body["accessToken"].as_str().is_some());
    let user_id = body["user"]["id"].as_i64().expect("user id") as i32;

    // --- duplicate registration ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/users/register",
            Some(json!({ "email": email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "dup body: {body}");
    assert_eq!(body["message"], "User with this email already exists");

    // --- login with wrong password ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/users/login",
            Some(json!({ "email": email, "password": "wrong" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "login body: {body}");
    assert_eq!(body["message"], "Invalid email or password");

    // --- login success ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/users/login",
            Some(json!({ "email": email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "login body: {body}");
    assert!(body["accessToken"].as_str().is_some());

    // --- find by email (normalizes case + whitespace) ---
    let lookup = format!("/users/find/by-email?email=%20{}%20", email.to_uppercase());
    let (status, body) = send(&app, request("GET", &lookup, None)).await;
    assert_eq!(status, StatusCode::OK, "find body: {body}");
    assert_eq!(body["email"], email);

    // --- get profile ---
    let (status, body) = send(&app, request("GET", &format!("/users/{user_id}"), None)).await;
    assert_eq!(status, StatusCode::OK, "profile body: {body}");
    assert_eq!(body["id"], user_id);

    // --- preferences ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            &format!("/users/{user_id}/preferences"),
            Some(json!({ "useCelsius": false, "darkMode": true })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "prefs body: {body}");
    assert_eq!(body["useCelsius"], false);
    assert_eq!(body["darkMode"], true);

    // --- profile update ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            &format!("/users/{user_id}/profile"),
            Some(json!({ "firstName": "Updated", "lastName": "Name", "phone": "12345" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "update body: {body}");
    assert_eq!(body["firstName"], "Updated");
    assert_eq!(body["lastName"], "Name");
    assert_eq!(body["phone"], "12345");

    // --- email conflict on profile update ---
    let other_email = unique_email("users-conflict");
    let (status, other) = send(
        &app,
        request(
            "POST",
            "/users/register",
            Some(json!({ "email": other_email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "other body: {other}");
    let other_id = other["user"]["id"].as_i64().expect("other id") as i32;

    let (status, body) = send(
        &app,
        request(
            "POST",
            &format!("/users/{user_id}/profile"),
            Some(json!({ "email": other_email })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "conflict body: {body}");
    assert_eq!(body["message"], "Email address is already in use");

    // --- delete with wrong password ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/users/{user_id}"),
            Some(json!({ "password": "wrong" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "delete body: {body}");
    assert_eq!(body["message"], "Incorrect password");

    // --- delete success ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/users/{user_id}"),
            Some(json!({ "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete body: {body}");
    assert_eq!(body["success"], true);

    // --- profile now missing ---
    let (status, body) = send(&app, request("GET", &format!("/users/{user_id}"), None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "missing body: {body}");
    assert_eq!(body["message"], "User not found");

    // Cleanup the second account (and guarantee both are gone).
    let _ = send(
        &app,
        request(
            "DELETE",
            &format!("/users/{other_id}"),
            Some(json!({ "password": password })),
        ),
    )
    .await;
    let _ = sqlx::query("DELETE FROM users WHERE id IN ($1, $2)")
        .bind(user_id)
        .bind(other_id)
        .execute(&pool)
        .await;
}
