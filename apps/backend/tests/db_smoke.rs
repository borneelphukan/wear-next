//! Optional integration test that validates the row models against the live
//! database. Skipped unless `RUN_DB_TESTS=1` is set so it stays CI-friendly.

use backend::{
    db,
    models::{Admin, AdminRole, CalendarEvent, User, Wardrobe},
};

#[tokio::test]
async fn models_decode_from_live_database() {
    if std::env::var("RUN_DB_TESTS").ok().as_deref() != Some("1") {
        eprintln!("skipping DB smoke test; set RUN_DB_TESTS=1 to run");
        return;
    }

    dotenvy::dotenv().ok();
    let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set");
    let pool = db::connect(&url).await.expect("connect to database");

    let admin: Option<Admin> = sqlx::query_as("SELECT * FROM admins ORDER BY id LIMIT 1")
        .fetch_optional(&pool)
        .await
        .expect("decode admins row");
    let admin = admin.expect("expected a seeded admin");
    assert!(
        matches!(
            admin.role,
            AdminRole::Ceo | AdminRole::ProjectManager | AdminRole::Sales | AdminRole::Hr
        ),
        "unexpected role"
    );

    let _: Option<User> = sqlx::query_as("SELECT * FROM users ORDER BY id LIMIT 1")
        .fetch_optional(&pool)
        .await
        .expect("decode users row");

    let _: Option<Wardrobe> = sqlx::query_as("SELECT * FROM wardrobes ORDER BY id LIMIT 1")
        .fetch_optional(&pool)
        .await
        .expect("decode wardrobes row");

    let _: Option<CalendarEvent> =
        sqlx::query_as("SELECT * FROM calendar_events ORDER BY id LIMIT 1")
            .fetch_optional(&pool)
            .await
            .expect("decode calendar_events row");
}
