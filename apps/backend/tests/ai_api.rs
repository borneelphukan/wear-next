//! End-to-end tests for `/ai`, using a local mock OpenAI server.
//! Skipped unless `RUN_DB_TESTS=1`.

use axum::{
    body::Body,
    extract::State,
    http::{header, HeaderMap, Request, StatusCode},
    routing::post,
    Json, Router,
};
use backend::{config::Config, db, routes, state::AppState};
use http_body_util::BodyExt;
use serde_json::{json, Value};
use tower::ServiceExt;

async fn base_state() -> Option<AppState> {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping AI API test; set RUN_DB_TESTS=1 to run");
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

/// Stand up a local server that mimics the two OpenAI endpoints the service uses.
async fn spawn_mock_openai(recommend_id: i32) -> String {
    async fn handler(
        State(id): State<i32>,
        headers: HeaderMap,
        Json(body): Json<Value>,
    ) -> Json<Value> {
        let auth = headers
            .get(header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok());
        assert_eq!(auth, Some("Bearer test-key"), "mock missing bearer auth");

        // The vision request is the only one with max_tokens: 300.
        if body["max_tokens"] == 300 {
            let content = json!({
                "apparel_name": "Mock Denim Jacket",
                "type": "Outerwear",
                "material": "Denim",
                "color": "Blue",
                "season": "Winter",
                "event": "Casual"
            })
            .to_string();
            return Json(json!({
                "choices": [{ "message": { "content": content } }]
            }));
        }

        let content = json!({
            "reply": "Wear **Blue Denim** today.",
            // Include a bogus id to prove recommendations are filtered to owned items.
            "recommendedItemIds": [id, 999999999]
        })
        .to_string();
        Json(json!({
            "model": "gpt-4o-mini",
            "choices": [{ "message": { "content": content } }],
            "usage": { "prompt_tokens": 10, "completion_tokens": 5, "total_tokens": 15 }
        }))
    }

    let app = Router::new()
        .route("/chat/completions", post(handler))
        .with_state(recommend_id);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0")
        .await
        .expect("bind mock");
    let addr = listener.local_addr().expect("mock addr");
    tokio::spawn(async move {
        axum::serve(listener, app).await.expect("mock server");
    });
    format!("http://{addr}")
}

fn with_openai(mut config: Config, base_url: String) -> Config {
    config.openai_api_key = Some("test-key".to_string());
    config.openai_base_url = base_url;
    config
}

#[tokio::test]
async fn ai_end_to_end() {
    let Some(base) = base_state().await else {
        return;
    };
    let pool = base.pool.clone();

    // Two states sharing the same pool: one pointed at the mock, one with no key.
    let mut mock_config = base.config.as_ref().clone();
    mock_config.openai_api_key = Some("test-key".to_string());
    let mut no_key_config = base.config.as_ref().clone();
    no_key_config.openai_api_key = None;

    // Register a user and an item so we know the id to hand the mock.
    let unauth_app = routes::router(AppState::new(mock_config.clone(), pool.clone()));
    let email = unique_email("ai-user");
    let (user_id, token) = register(&unauth_app, &email).await;

    let (status, body) = send(
        &unauth_app,
        request(
            "POST",
            "/wardrobe",
            Some(&token),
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
    assert_eq!(status, StatusCode::CREATED, "create item: {body}");
    let item_id = body["id"].as_i64().expect("item id") as i32;

    // Now that the id is known, start the mock and point a fresh state at it.
    let mock_url = spawn_mock_openai(item_id).await;
    let app = routes::router(AppState::new(
        with_openai(mock_config.clone(), mock_url),
        pool.clone(),
    ));

    // --- unauthenticated ---
    let (status, body) = send(
        &app,
        request("POST", "/ai/chat", None, Some(json!({ "message": "hi" }))),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "unauth chat: {body}");
    assert_eq!(body["message"], "No token provided");

    let (status, body) = send(
        &app,
        request(
            "POST",
            "/ai/analyze-apparel",
            None,
            Some(json!({ "image": "abc" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "unauth analyze: {body}");

    // --- chat: prompt/parse/recommendation flow ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/ai/chat",
            Some(&token),
            Some(json!({
                "message": "What should I wear today?",
                "conversationHistory": [
                    { "role": "user", "content": "Hello" },
                    { "role": "assistant", "content": "Hi! How can I help?" }
                ],
                "weatherData": {
                    "temperature": 12.5,
                    "condition": "Rain",
                    "cityName": "Paris"
                }
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "chat body: {body}");
    assert_eq!(body["reply"], "Wear **Blue Denim** today.");
    assert_eq!(body["model"], "gpt-4o-mini");
    assert_eq!(body["usage"]["total_tokens"], 15);
    let recommended = body["recommendedItems"].as_array().expect("recommended");
    assert_eq!(
        recommended.len(),
        1,
        "bogus id not filtered: {recommended:?}"
    );
    assert_eq!(recommended[0]["id"], item_id);
    assert_eq!(recommended[0]["apparel_name"], "Blue Denim Jacket");
    assert_eq!(recommended[0]["type"], "Outerwear");

    // --- analyze-apparel via mocked vision ---
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/ai/analyze-apparel",
            Some(&token),
            Some(json!({ "image": "ZmFrZQ==" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "analyze body: {body}");
    assert_eq!(body["apparel_name"], "Mock Denim Jacket");
    assert_eq!(body["type"], "Outerwear");
    assert_eq!(body["material"], "Denim");

    // --- analyze-apparel fallback when no key is configured ---
    let no_key_app = routes::router(AppState::new(no_key_config, pool.clone()));
    let (status, body) = send(
        &no_key_app,
        request(
            "POST",
            "/ai/analyze-apparel",
            Some(&token),
            Some(json!({ "image": "ZmFrZQ==" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "fallback body: {body}");
    assert_eq!(body["apparel_name"], "Simulated Classic Tee");
    assert_eq!(body["color"], "Black");
    assert_eq!(body["season"], "Summer");

    // Cleanup (cascades to wardrobe).
    let _ = sqlx::query("DELETE FROM users WHERE id = $1")
        .bind(user_id)
        .execute(&pool)
        .await;
}
