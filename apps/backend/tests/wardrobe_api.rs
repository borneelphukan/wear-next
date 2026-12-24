//! End-to-end tests for the auth-guarded `/wardrobe` routes.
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
        eprintln!("skipping wardrobe API test; set RUN_DB_TESTS=1 to run");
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

fn request(method: &str, uri: &str, token: Option<&str>, body: Option<Value>) -> Request<Body> {
    let mut builder = Request::builder().method(method).uri(uri);
    if let Some(token) = token {
        builder = builder.header(header::AUTHORIZATION, format!("Bearer {token}"));
    }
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

async fn register(app: &Router, email: &str) -> (i32, String) {
    let (status, body) = send(
        app,
        request(
            "POST",
            "/users/register",
            None,
            Some(json!({ "email": email, "password": "secret123" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register body: {body}");
    (
        body["user"]["id"].as_i64().expect("user id") as i32,
        body["accessToken"]
            .as_str()
            .expect("access token")
            .to_string(),
    )
}

#[tokio::test]
async fn wardrobe_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let pool = state.pool.clone();
    let app = routes::router(state);

    let owner_email = unique_email("wardrobe-owner");
    let (owner_id, owner_token) = register(&app, &owner_email).await;

    let stranger_email = unique_email("wardrobe-stranger");
    let (stranger_id, stranger_token) = register(&app, &stranger_email).await;

    // --- unauthenticated access ---
    let (status, body) = send(&app, request("GET", "/wardrobe", None, None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "body: {body}");
    assert_eq!(body["message"], "No token provided");

    // --- create ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/wardrobe",
            Some(&owner_token),
            Some(json!({
                "apparel_name": "Blue Denim Jacket",
                "type": "Outerwear",
                "material": "Denim",
                "color": "Blue",
                "season": "Winter",
                "event": "Casual"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create body: {body}");
    assert_eq!(body["userId"], owner_id);
    assert_eq!(body["apparel_name"], "Blue Denim Jacket");
    assert_eq!(body["type"], "Outerwear");
    assert!(body["photo"].is_null());
    let item_id = body["id"].as_i64().expect("item id") as i32;

    // --- list ---
    let (status, body) = send(&app, request("GET", "/wardrobe", Some(&owner_token), None)).await;
    assert_eq!(status, StatusCode::OK, "list body: {body}");
    assert_eq!(body.as_array().expect("array").len(), 1);

    // --- filters ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            "/wardrobe?search=denim&type=Outerwear&color=Blue&season=Winter",
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "filter body: {body}");
    assert_eq!(body.as_array().expect("array").len(), 1);

    let (status, body) = send(
        &app,
        request("GET", "/wardrobe?search=nomatch", Some(&owner_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "empty body: {body}");
    assert_eq!(body.as_array().expect("array").len(), 0);

    // --- ownership scoping ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/wardrobe/{item_id}"),
            Some(&stranger_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "stranger body: {body}");
    assert_eq!(body["message"], "Item not found");

    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/wardrobe/{item_id}"),
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "owner body: {body}");
    assert_eq!(body["id"], item_id);

    // --- update (partial) ---
    let (status, body) = send(
        &app,
        request(
            "PUT",
            &format!("/wardrobe/{item_id}"),
            Some(&owner_token),
            Some(json!({ "apparel_name": "Updated Jacket", "season": "Autumn" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "update body: {body}");
    assert_eq!(body["apparel_name"], "Updated Jacket");
    assert_eq!(body["season"], "Autumn");
    assert_eq!(body["color"], "Blue", "untouched field changed");

    let (status, _) = send(
        &app,
        request(
            "PUT",
            &format!("/wardrobe/{item_id}"),
            Some(&stranger_token),
            Some(json!({ "apparel_name": "Hijacked" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    // --- delete scoping ---
    let (status, _) = send(
        &app,
        request(
            "DELETE",
            &format!("/wardrobe/{item_id}"),
            Some(&stranger_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/wardrobe/{item_id}"),
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete body: {body}");
    assert_eq!(body["id"], item_id);

    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/wardrobe/{item_id}"),
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "after delete: {body}");

    // Cleanup (user deletion cascades to wardrobes).
    let _ = sqlx::query("DELETE FROM users WHERE id IN ($1, $2)")
        .bind(owner_id)
        .bind(stranger_id)
        .execute(&pool)
        .await;
}
