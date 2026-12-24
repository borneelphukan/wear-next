use std::env;

use anyhow::{Context, Result};

/// Runtime configuration, sourced from the environment (`.env` is loaded first
/// by `main`). Field names mirror the Nest backend's environment variables.
#[allow(dead_code)] // some fields are consumed by later steps (DB, JWT, AI)
#[derive(Debug, Clone)]
pub struct Config {
    pub port: u16,
    pub database_url: String,
    pub jwt_secret: String,
    pub openai_api_key: Option<String>,
    pub openai_base_url: String,
}

impl Config {
    pub fn from_env() -> Result<Self> {
        let port = env::var("PORT")
            .ok()
            .and_then(|value| value.parse::<u16>().ok())
            .unwrap_or(4000);

        let database_url =
            env::var("DATABASE_URL").context("DATABASE_URL must be set in the environment")?;

        // Keep the same default as the Nest backend so tokens stay compatible.
        let jwt_secret =
            env::var("JWT_SECRET").unwrap_or_else(|_| "wearnextsupersecretjwtkey".to_string());

        let openai_api_key = env::var("OPENAI_API_KEY")
            .ok()
            .filter(|value| !value.trim().is_empty());

        // Same default as the OpenAI SDK the Nest backend uses. Overridable so
        // tests can point the client at a local mock server.
        let openai_base_url = env::var("OPENAI_BASE_URL")
            .ok()
            .filter(|value| !value.trim().is_empty())
            .unwrap_or_else(|| "https://api.openai.com/v1".to_string());

        Ok(Self {
            port,
            database_url,
            jwt_secret,
            openai_api_key,
            openai_base_url,
        })
    }
}
