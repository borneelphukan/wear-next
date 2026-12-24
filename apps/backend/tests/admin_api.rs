//! End-to-end tests for the auth-guarded `/admin` routes.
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
        eprintln!("skipping admin API test; set RUN_DB_TESTS=1 to run");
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

/// Register an admin, then force its role directly in the database.
async fn make_admin(app: &Router, db: &sqlx::PgPool, email: &str, role: &str) -> (i32, String) {
    let password = "admin-secret-123";
    let (status, body) = send(
        app,
        request(
            "POST",
            "/admin/auth/register",
            None,
            Some(json!({
                "email": email,
                "password": password,
                "firstName": "Test",
                "lastName": "Admin"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register admin: {body}");
    let id = body["user"]["id"].as_i64().expect("admin id") as i32;

    sqlx::query("UPDATE admins SET role = $1::\"AdminRole\" WHERE id = $2")
        .bind(role)
        .bind(id)
        .execute(db)
        .await
        .expect("set role");

    let (status, body) = send(
        app,
        request(
            "POST",
            "/admin/auth/login",
            None,
            Some(json!({ "email": email, "password": password })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "login admin: {body}");
    let token = body["accessToken"].as_str().expect("token").to_string();
    (id, token)
}

/// The seeded database already has a CEO. Temporarily demote every other CEO so
/// the test admin is the only one, run `body`, then restore the original roles.
async fn with_single_ceo<F, Fut>(db: &sqlx::PgPool, keep_id: i32, body: F) -> Value
where
    F: FnOnce() -> Fut,
    Fut: std::future::Future<Output = Value>,
{
    let originals: Vec<(i32, String)> = sqlx::query_as::<_, (i32, String)>(
        r#"SELECT id, role::text FROM admins WHERE role = 'CEO' AND id <> $1"#,
    )
    .bind(keep_id)
    .fetch_all(db)
    .await
    .expect("select ceos");

    for (id, _) in &originals {
        sqlx::query("UPDATE admins SET role = 'PROJECT_MANAGER'::\"AdminRole\" WHERE id = $1")
            .bind(id)
            .execute(db)
            .await
            .expect("demote ceo");
    }

    let result = body().await;

    for (id, role) in originals {
        sqlx::query("UPDATE admins SET role = $1::\"AdminRole\" WHERE id = $2")
            .bind(role)
            .bind(id)
            .execute(db)
            .await
            .expect("restore ceo");
    }

    result
}

#[tokio::test]
async fn admin_end_to_end() {
    let Some(state) = test_state().await else {
        return;
    };
    let pool = state.pool.clone();
    let app = routes::router(state);

    let ceo_email = unique_email("admin-ceo");
    let (ceo_id, ceo_token) = make_admin(&app, &pool, &ceo_email, "CEO").await;

    let pm_email = unique_email("admin-pm");
    let (pm_id, pm_token) = make_admin(&app, &pool, &pm_email, "PROJECT_MANAGER").await;

    // --- unauthenticated ---
    let (status, body) = send(&app, request("GET", "/admin/dashboard/stats", None, None)).await;
    assert_eq!(status, StatusCode::UNAUTHORIZED, "body: {body}");

    // --- a user allowed only via the admin guard ---
    let user_email = unique_email("admin-target");
    let (status, body) = send(
        &app,
        request(
            "POST",
            "/users/register",
            None,
            Some(json!({
                "email": user_email,
                "password": "secret123",
                "firstName": "Target",
                "lastName": "User"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "register user: {body}");
    let user_id = body["user"]["id"].as_i64().expect("user id") as i32;
    let user_token = body["accessToken"]
        .as_str()
        .expect("user token")
        .to_string();

    // Give the user one wardrobe item and one event so listings/stats have data.
    let (status, item) = send(
        &app,
        request(
            "POST",
            "/wardrobe",
            Some(&user_token),
            Some(json!({
                "apparel_name": "Admin Search Jacket",
                "type": "Outerwear",
                "material": "Denim",
                "color": "Blue",
                "season": "Winter",
                "event": "Casual"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create item: {item}");
    let item_id = item["id"].as_i64().expect("item id") as i32;

    let (status, event) = send(
        &app,
        request(
            "POST",
            "/calendar-events",
            Some(&user_token),
            Some(json!({
                "title": "Admin Search Meeting",
                "type": "Work",
                "dateKey": "2026-12-20"
            })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::CREATED, "create event: {event}");
    let event_id = event["id"].as_i64().expect("event id") as i32;

    // --- dashboard stats ---
    let (status, body) = send(
        &app,
        request("GET", "/admin/dashboard/stats", Some(&ceo_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "dashboard: {body}");
    assert!(body["totalUsers"].as_i64().unwrap_or(0) >= 1);
    assert!(body["totalWardrobeItems"].as_i64().unwrap_or(0) >= 1);
    assert!(body["totalEvents"].as_i64().unwrap_or(0) >= 1);
    assert!(body["recentUsers"].is_array());
    assert!(body["recentItems"].is_array());
    assert!(body["recentEvents"].is_array());
    // Recent items include a user object without the email field.
    let recent_item = &body["recentItems"][0];
    assert!(recent_item["user"]["id"].is_number());
    assert!(recent_item["user"].get("email").is_none());

    // --- admin users list (search + pagination shape) ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/admin/users?search={user_email}&page=1&limit=10"),
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "users list: {body}");
    assert_eq!(body["page"], 1);
    assert_eq!(body["limit"], 10);
    assert_eq!(body["total"], 1);
    assert_eq!(body["totalPages"], 1);
    let found = &body["users"][0];
    assert_eq!(found["id"], user_id);
    assert_eq!(found["_count"]["wardrobes"], 1);
    assert_eq!(found["_count"]["calendarEvents"], 1);
    assert_eq!(found["_count"]["devices"], 0);
    assert!(found.get("password").is_none());

    // --- admin user detail ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/admin/users/{user_id}"),
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "user detail: {body}");
    assert_eq!(body["id"], user_id);
    assert_eq!(body["email"], user_email);
    assert!(body.get("password").is_none());
    assert_eq!(body["wardrobes"].as_array().expect("wardrobes").len(), 1);
    assert_eq!(body["calendarEvents"].as_array().expect("events").len(), 1);
    assert!(body["devices"].is_array());

    let (status, body) = send(
        &app,
        request("GET", "/admin/users/999999999", Some(&ceo_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "missing user: {body}");
    assert_eq!(body["message"], "User not found");

    // --- admin wardrobe list ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            "/admin/wardrobe?search=Admin%20Search",
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "wardrobe list: {body}");
    assert_eq!(body["total"], 1);
    let ward = &body["items"][0];
    assert_eq!(ward["id"], item_id);
    assert_eq!(ward["user"]["id"], user_id);
    assert_eq!(ward["user"]["email"], user_email);

    // --- admin wardrobe stats ---
    let (status, body) = send(
        &app,
        request("GET", "/admin/wardrobe/stats", Some(&ceo_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "wardrobe stats: {body}");
    assert!(body["totalItems"].as_i64().unwrap_or(0) >= 1);
    let by_type = body["byType"].as_array().expect("byType");
    let outerwear = by_type
        .iter()
        .find(|row| row["type"] == "Outerwear")
        .expect("outerwear row");
    assert!(outerwear["_count"].is_number());
    assert!(body["byMaterial"].is_array());
    assert!(body["byColor"].is_array());
    assert!(body["bySeason"].is_array());

    // --- admin events list + stats ---
    let (status, body) = send(
        &app,
        request(
            "GET",
            "/admin/events?search=Admin%20Search",
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "events list: {body}");
    assert_eq!(body["total"], 1);
    assert_eq!(body["events"][0]["user"]["email"], user_email);

    let (status, body) = send(
        &app,
        request("GET", "/admin/events/stats", Some(&ceo_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "event stats: {body}");
    assert!(body["totalEvents"].as_i64().unwrap_or(0) >= 1);
    assert!(body["uniqueUsers"].as_i64().unwrap_or(0) >= 1);
    let event_types = body["byType"].as_array().expect("byType");
    let work = event_types
        .iter()
        .find(|row| row["type"] == "Work")
        .expect("work row");
    assert!(work["_count"].is_number());

    // --- non-CEO cannot delete resources ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/admin/wardrobe/{item_id}"),
            Some(&pm_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "pm delete item: {body}");
    assert_eq!(body["message"], "Only CEO can delete resources");

    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/admin/users/{user_id}"),
            Some(&pm_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "pm delete user: {body}");

    // --- settings: dark mode toggle ---
    let (status, body) = send(
        &app,
        request(
            "PATCH",
            "/admin/settings",
            Some(&pm_token),
            Some(json!({ "darkMode": true })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "settings: {body}");
    assert_eq!(body["darkMode"], true);
    assert_eq!(body["role"], "PROJECT_MANAGER");
    assert!(body.get("password").is_none());

    // --- settings: only one CEO allowed (ceo is still around) ---
    let (status, body) = send(
        &app,
        request(
            "PATCH",
            "/admin/settings",
            Some(&pm_token),
            Some(json!({ "role": "CEO" })),
        ),
    )
    .await;
    assert_eq!(status, StatusCode::FORBIDDEN, "second ceo: {body}");
    assert_eq!(
        body["message"],
        "Only one CEO allowed. Demote the current CEO first."
    );

    // --- last CEO cannot delete their own account ---
    let ceo_delete = with_single_ceo(&pool, ceo_id, || async {
        send(
            &app,
            request("DELETE", "/admin/account", Some(&ceo_token), None),
        )
        .await
        .1
    })
    .await;
    assert_eq!(
        ceo_delete["message"],
        "Cannot delete the only CEO account. Assign another CEO first."
    );

    // --- non-CEO can delete their own account ---
    let (status, body) = send(
        &app,
        request("DELETE", "/admin/account", Some(&pm_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "delete pm: {body}");
    assert_eq!(body["success"], true);
    assert_eq!(body["message"], "Admin account deleted");

    // --- CEO deletes the user <-> cascade removes item and event ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            &format!("/admin/users/{user_id}"),
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "ceo delete user: {body}");
    assert_eq!(body["success"], true);
    assert_eq!(body["message"], "User deleted");

    let (status, body) = send(
        &app,
        request(
            "GET",
            &format!("/admin/wardrobe?search={item_id}"),
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::OK, "search after cascade: {body}");
    let _ = body;
    let remaining: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM wardrobes WHERE id = $1")
        .bind(item_id)
        .fetch_one(&pool)
        .await
        .expect("count item");
    assert_eq!(remaining, 0);
    let remaining: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM calendar_events WHERE id = $1")
        .bind(event_id)
        .fetch_one(&pool)
        .await
        .expect("count event");
    assert_eq!(remaining, 0);

    // --- CEO delete wardrobe/event endpoints ---
    let (status, body) = send(
        &app,
        request(
            "DELETE",
            "/admin/wardrobe/999999999",
            Some(&ceo_token),
            None,
        ),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "missing item: {body}");
    assert_eq!(body["message"], "Wardrobe item not found");

    let (status, body) = send(
        &app,
        request("DELETE", "/admin/events/999999999", Some(&ceo_token), None),
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND, "missing event: {body}");
    assert_eq!(body["message"], "Event not found");

    // Cleanup admins.
    let _ = sqlx::query("DELETE FROM admins WHERE id IN ($1, $2)")
        .bind(ceo_id)
        .bind(pm_id)
        .execute(&pool)
        .await;
}
