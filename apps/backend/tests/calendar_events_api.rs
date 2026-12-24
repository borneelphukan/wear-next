//! End-to-end tests for the auth-guarded `/calendar-events` routes.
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
        eprintln!("skipping calendar API test; set RUN_DB_TESTS=1 to run");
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

async fn create_event(app: &Router, token: &str, body: Value) -> (StatusCode, Value) {
    send(
        app,
        request("POST", "/calendar-events", Some(token), Some(body)),
    )
    .await
}

#[tokio::test]
async fn calendar_events_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let pool = state.pool.clone();
    let app = routes::router(state);

    let owner_email = unique_email("calendar-owner");
    let (owner_id, owner_token) = register(&app, &owner_email).await;

    let stranger_email = unique_email("calendar-stranger");
    let (stranger_id, stranger_token) = register(&app, &stranger_email).await;

    // --- unauthenticated ---
    let (status, body) = send(&app, request("GET", "/calendar-events", None, None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "body: {body}");

    // --- create events ---
    let (status, standup) = create_event(
        &app,
        &owner_token,
        json!({
            "title": "Morning Standup",
            "type": "Work",
            "time": "09:00",
            "from": "09:00",
            "to": "09:30",
            "dateKey": "2026-12-13"
        }),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "standup: {standup}");
    assert_eq!(standup["userId"], owner_id);
    assert_eq!(standup["dateKey"], "2026-12-13");
    assert_eq!(standup["from"], "09:00");
    let standup_id = standup["id"].as_i64().expect("standup id") as i32;

    let (status, lunch) = create_event(
        &app,
        &owner_token,
        json!({
            "title": "Lunch",
            "type": "Personal",
            "from": "12:00",
            "dateKey": "2026-12-13"
        }),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "lunch: {lunch}");
    assert!(lunch["time"].is_null());

    let (status, flight) = create_event(
        &app,
        &owner_token,
        json!({
            "title": "Early Flight",
            "type": "Travel",
            "from": "08:00",
            "dateKey": "2026-12-14"
        }),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "flight: {flight}");

    let (status, anytime) = create_event(
        &app,
        &owner_token,
        json!({
            "title": "Anytime Task",
            "type": "Personal",
            "dateKey": "2026-12-15"
        }),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "anytime: {anytime}");
    assert!(anytime["time"].is_null());
    assert!(anytime["from"].is_null());
    assert!(anytime["to"].is_null());

    // --- list ordered by "from" asc, nulls last ---
    let (status, body) = send(
        &app,
        request("GET", "/calendar-events", Some(&owner_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "list body: {body}");
    let titles: Vec<&str> = body
        .as_array()
        .expect("array")
        .iter()
        .map(|event| event["title"].as_str().unwrap_or_default())
        .collect();
    assert_eq!(
        titles,
        vec!["Early Flight", "Morning Standup", "Lunch", "Anytime Task"]
    );

    // --- dateKey filter ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            "/calendar-events?dateKey=2026-12-13",
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "filter body: {body}");
    let titles: Vec<&str> = body
        .as_array()
        .expect("array")
        .iter()
        .map(|event| event["title"].as_str().unwrap_or_default())
        .collect();
    assert_eq!(titles, vec!["Morning Standup", "Lunch"]);

    // --- partial update ---
    let (status, body) = send(
        &app,
        request(
            "PUT",
            &format!("/calendar-events/{standup_id}"),
            Some(&owner_token),
            Some(json!({ "title": "Updated Standup", "time": "09:15" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "update body: {body}");
    assert_eq!(body["title"], "Updated Standup");
    assert_eq!(body["time"], "09:15");
    assert_eq!(body["type"], "Work", "untouched field changed");
    assert_eq!(body["dateKey"], "2026-12-13");

    // --- ownership scoping ---
    let (status, _) = send(
        &app,
        request(
            "PUT",
            &format!("/calendar-events/{standup_id}"),
            Some(&stranger_token),
            Some(json!({ "title": "Hijacked" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    let (status, _) = send(
        &app,
        request(
            "DELETE",
            &format!("/calendar-events/{standup_id}"),
            Some(&stranger_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    // --- delete ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/calendar-events/{standup_id}"),
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete body: {body}");
    assert_eq!(body["id"], standup_id);

    let (status, _) = send(
        &app,
        request(
            "DELETE",
            &format!("/calendar-events/{standup_id}"),
            Some(&owner_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);

    // Cleanup remaining events via user cascade.
    let _ = sqlx::query("DELETE FROM users WHERE id IN ($1, $2)")
        .bind(owner_id)
        .bind(stranger_id)
        .execute(&pool)
        .await;
}
