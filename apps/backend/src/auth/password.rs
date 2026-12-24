use anyhow::{Context, Result};

/// Hash a plaintext password with bcrypt cost 10 (same as the Nest backend).
pub fn hash(plain: &str) -> Result<String> {
    bcrypt::hash(plain, 10).context("failed to hash password")
}

/// Verify a plaintext password against a bcrypt hash. Invalid hashes simply
/// fail verification rather than erroring.
pub fn verify(plain: &str, hash: &str) -> bool {
    bcrypt::verify(plain, hash).unwrap_or(false)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hash_and_verify_roundtrip() {
        let hashed = hash("secret-password").expect("hash");
        assert!(verify("secret-password", &hashed));
        assert!(!verify("wrong-password", &hashed));
    }
}
