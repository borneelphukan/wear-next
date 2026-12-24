use std::sync::Arc;

use sqlx::PgPool;
use sea_orm::DatabaseConnection;

use crate::{config::Config, db::connect, rate_limit::RateLimiter};
use anyhow::Context;

/// Shared application state handed to every handler via `axum::extract::State`.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub pool: PgPool,
    pub db: DatabaseConnection,
    /// Reused HTTP client for outbound calls (OpenAI).
    pub http: reqwest::Client,
    /// Per-IP rate limiter backing the throttling middleware.
    pub limiter: Arc<RateLimiter>,
}

impl AppState {
    pub async fn new(config: Config) -> anyhow::Result<Self> {
        let pool = sqlx::postgres::PgPool::connect(&config.database_url)
            .await
            .context("failed to connect to PostgreSQL")?;

        let db = connect(&config.database_url).await?;

        Ok(Self {
            config: Arc::new(config),
            pool,
            db,
            http: reqwest::Client::new(),
            limiter: Arc::new(RateLimiter::default()),
        })
    }
}