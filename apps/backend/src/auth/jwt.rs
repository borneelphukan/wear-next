use anyhow::{Context, Result};
use jsonwebtoken::{decode, encode, Algorithm, DecodingKey, EncodingKey, Header, Validation};
use serde::{Deserialize, Serialize};

use crate::models::AdminRole;

/// JWT claims compatible with the Nest backend.
///
/// Users carry `{ sub, email }`; admins additionally carry `role`. `iat` is
/// included for parity with `jsonwebtoken`'s behavior in Node. No `exp` is set,
/// matching the Nest configuration (`JwtModule` without `expiresIn`).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Claims {
    pub sub: i32,
    pub email: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub role: Option<AdminRole>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub iat: Option<i64>,
}

impl Claims {
    pub fn user(sub: i32, email: impl Into<String>) -> Self {
        Self {
            sub,
            email: email.into(),
            role: None,
            iat: Some(now_ts()),
        }
    }

    pub fn admin(sub: i32, email: impl Into<String>, role: AdminRole) -> Self {
        Self {
            sub,
            email: email.into(),
            role: Some(role),
            iat: Some(now_ts()),
        }
    }
}

/// Sign claims with HS256, exactly like Nest's `JwtService.signAsync`.
pub fn sign(claims: &Claims, secret: &str) -> Result<String> {
    let key = EncodingKey::from_secret(secret.as_bytes()).context("invalid JWT secret")?;
    encode(&Header::default(), claims, &key).context("failed to sign JWT")
}

/// Verify an HS256 token. Returns `None` for any invalid token.
///
/// Nest tokens do not include an `exp` claim, so expiration is not required or
/// enforced here.
pub fn verify(token: &str, secret: &str) -> Option<Claims> {
    let mut validation = Validation::new(Algorithm::HS256);
    validation.validate_exp = false;
    validation.required_spec_claims.clear();

    let key = DecodingKey::from_secret(secret.as_bytes()).ok()?;
    decode::<Claims>(token, &key, &validation)
        .ok()
        .map(|data| data.claims)
}

fn now_ts() -> i64 {
    chrono::Utc::now().timestamp()
}
