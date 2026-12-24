//! Optional integration tests for the auth extractors against the live DB.
//! Skipped unless `RUN_DB_TESTS=1`.

use axum::extract::FromRequestParts;
use axum::http::{header, Request};
use backend::{
    auth::{
        extractors::{AdminContext, AuthUser},
        jwt::{self, Claims},
    },
    config::Config,
    db,
    models::AdminRole,
    state::AppState,
};

async fn test_state() -> Option<AppState> {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping auth DB test; set RUN_DB_TESTS=1 to run");
        return None;
    }
    dotenvy::dotenv().ok();
    let config = Config::from_env().expect("config");
    let pool = db::connect(&config.database_url).await.expect("connect");
    Some(AppState::new(config, pool))
}

#[tokio::test]
async fn valid_bearer_token_is_decoded() {
    let Some(state) = test_state().await else {
        return;
    };

    let token = jwt::sign(
        &Claims::user(42, "someone@example.com"),
        &state.config.jwt_secret,
    )
    .expect("sign token");

    let request = Request::builder()
        .header(header::AUTHORIZATION, format!("Bearer {token}"))
        .body(())
        .unwrap();
    let (mut parts, _) = request.into_parts();

    let user = AuthUser::from_request_parts(&mut parts, &state)
        .await
        .expect("valid token should authenticate");

    assert_eq!(user.sub, 42);
    assert_eq!(user.email, "someone@example.com");
}

#[tokio::test]
async fn missing_token_is_unauthorized() {
    let Some(state) = test_state().await else {
        return;
    };

    let request = Request::builder().body(()).unwrap();
    let (mut parts, _) = request.into_parts();

    let error = AuthUser::from_request_parts(&mut parts, &state)
        .await
        .expect_err("missing token should be rejected");

    assert!(matches!(
        error,
        backend::error::AppError::Unauthorized(message) if message == "No token provided"
    ));
}

#[tokio::test]
async fn invalid_bearer_token_is_unauthorized() {
    let Some(state) = test_state().await else {
        return;
    };

    let request = Request::builder()
        .header(header::AUTHORIZATION, "Bearer not-a-real-token")
        .body(())
        .unwrap();
    let (mut parts, _) = request.into_parts();

    let error = AuthUser::from_request_parts(&mut parts, &state)
        .await
        .expect_err("invalid token should be rejected");

    assert!(matches!(
        error,
        backend::error::AppError::Unauthorized(message) if message == "Invalid token"
    ));
}

#[tokio::test]
async fn email_header_fallback_resolves_existing_user() {
    let Some(state) = test_state().await else {
        return;
    };

    let existing: Option<(i32, String)> =
        sqlx::query_as("SELECT id, email FROM users ORDER BY id LIMIT 1")
            .fetch_optional(&state.pool)
            .await
            .expect("query users");

    // Reuse an existing user, or create a throwaway one so the fallback query
    // is always exercised.
    let (id, email, created) = match existing {
        Some((id, email)) => (id, email, false),
        None => {
            let email = format!(
                "auth-smoke-{}@test.local",
                chrono::Utc::now().timestamp_millis()
            );
            let id: i32 = sqlx::query_scalar(
                r#"
                INSERT INTO users (email, password, "firstName", "lastName", "updatedAt")
                VALUES ($1, 'x', 'Smoke', 'Test', CURRENT_TIMESTAMP)
                RETURNING id
                "#,
            )
            .bind(&email)
            .fetch_one(&state.pool)
            .await
            .expect("insert temp user");
            (id, email, true)
        }
    };

    let request = Request::builder()
        .header("x-user-email", &email)
        .body(())
        .unwrap();
    let (mut parts, _) = request.into_parts();

    let user = AuthUser::from_request_parts(&mut parts, &state)
        .await
        .expect("email header should authenticate");

    assert_eq!(user.sub, id);
    assert_eq!(user.email, email);

    if created {
        sqlx::query("DELETE FROM users WHERE id = $1")
            .bind(id)
            .execute(&state.pool)
            .await
            .expect("cleanup temp user");
    }
}

#[tokio::test]
async fn admin_context_requires_admin_row() {
    let Some(state) = test_state().await else {
        return;
    };

    let admin: Option<(i32, String, AdminRole)> =
        sqlx::query_as("SELECT id, email, role FROM admins ORDER BY id LIMIT 1")
            .fetch_optional(&state.pool)
            .await
            .expect("query admins");

    let Some((id, email, role)) = admin else {
        eprintln!("no admins in database; skipping admin context test");
        return;
    };

    let token = jwt::sign(&Claims::admin(id, email, role), &state.config.jwt_secret)
        .expect("sign admin token");

    let request = Request::builder()
        .header(header::AUTHORIZATION, format!("Bearer {token}"))
        .body(())
        .unwrap();
    let (mut parts, _) = request.into_parts();

    let ctx = AdminContext::from_request_parts(&mut parts, &state)
        .await
        .expect("admin token should authenticate");

    assert_eq!(ctx.id, id);
}

#[tokio::test]
async fn admin_context_rejects_non_admin() {
    let Some(state) = test_state().await else {
        return;
    };

    let token = jwt::sign(
        &Claims::user(999_999, "not-an-admin@test.local"),
        &state.config.jwt_secret,
    )
    .expect("sign token");

    let request = Request::builder()
        .header(header::AUTHORIZATION, format!("Bearer {token}"))
        .body(())
        .unwrap();
    let (mut parts, _) = request.into_parts();

    let error = AdminContext::from_request_parts(&mut parts, &state)
        .await
        .expect_err("non-admin should be forbidden");

    assert!(matches!(
        error,
        backend::error::AppError::Forbidden(message) if message == "Admin access required"
    ));
}
