//! End-to-end tests for `/admin/auth` against the live database.
//! Skipped unless `RUN_DB_TESTS=1`.

use axum::{
    body::Body,
    http::{header, Request, StatusCode},
    Router,
};
use backend::{auth::jwt, config::Config, db, models::AdminRole, routes, state::AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

async fn test_state() -> Option<AppState> {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping admin auth test; set RUN_DB_TESTS=1 to run");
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
async fn admin_auth_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let pool = state.pool.clone();
    let secret = state.config.jwt_secret.clone();

    let existing_admins: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM admins")
        .fetch_one(&pool)
        .await
        .expect("count admins");

    let app = routes::router(state);

    let email = unique_email("admin-auth");
    let password = "admin-secret-123";

    // --- register (first admin rule) ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/register",
            Some(json!({
                "email": email,
                "password": password,
                "firstName": "Test",
                "lastName": "Admin"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register body: {body}");
    assert_eq!(body["user"]["email"], email);
    assert_eq!(body["user"]["firstName"], "Test");
    assert_eq!(body["user"]["lastName"], "Admin");
    assert!(body["user"].get("password").is_none(), "password leaked");

    let (expected_role, expected_enum) = if existing_admins == 0 {
        ("CEO", AdminRole::Ceo)
    } else {
        ("PROJECT_MANAGER", AdminRole::ProjectManager)
    };
    assert_eq!(body["user"]["role"], expected_role);

    let token = body["accessToken"].as_str().expect("token").to_string();
    let claims = jwt::verify(&token, &secret).expect("verify token");
    assert_eq!(claims.role, Some(expected_enum));
    assert_eq!(claims.email, email);

    let admin_id = body["user"]["id"].as_i64().expect("admin id") as i32;

    // --- duplicate registration ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/register",
            Some(json!({ "email": email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CONFLICT, "dup body: {body}");
    assert_eq!(body["message"], "Admin with this email already exists");

    // --- second admin defaults names to "" and is PROJECT_MANAGER ---
    let second_email = unique_email("admin-auth-second");
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/register",
            Some(json!({ "email": second_email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "second body: {body}");
    assert_eq!(body["user"]["firstName"], "");
    assert_eq!(body["user"]["lastName"], "");
    assert_eq!(body["user"]["role"], "PROJECT_MANAGER");
    let second_id = body["user"]["id"].as_i64().expect("second id") as i32;

    // --- login wrong password ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/login",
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
            "/admin/auth/login",
            Some(json!({ "email": email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "login body: {body}");
    assert_eq!(body["user"]["role"], expected_role);
    let token = body["accessToken"].as_str().expect("login token");
    assert_eq!(
        jwt::verify(token, &secret)
            .expect("verify login token")
            .role,
        Some(expected_enum)
    );

    // --- unknown admin ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/admin/auth/login",
            Some(json!({ "email": "nobody@test.local", "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "unknown body: {body}");
    assert_eq!(body["message"], "Invalid email or password");

    // Cleanup.
    let _ = sqlx::query("DELETE FROM admins WHERE id IN ($1, $2)")
        .bind(admin_id)
        .bind(second_id)
        .execute(&pool)
        .await;
}
