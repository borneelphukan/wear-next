use chrono::NaiveDateTime;
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

/// Serialize/deserialize `timestamp without time zone` values as an ISO-8601
/// UTC string with millisecond precision and a trailing `Z`.
pub mod datetime {
    use chrono::NaiveDateTime;
    use serde::{Deserialize, Deserializer, Serializer};

    const FORMAT: &str = "%Y-%m-%dT%H:%M:%S%.3fZ";

    pub fn serialize<S>(value: &NaiveDateTime, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: Serializer,
    {
        serializer.serialize_str(&value.format(FORMAT).to_string())
    }

    pub fn deserialize<'de, D>(deserializer: D) -> Result<NaiveDateTime, D::Error>
    where
        D: Deserializer<'de>,
    {
        let raw = String::deserialize(deserializer)?;
        NaiveDateTime::parse_from_str(&raw, FORMAT)
            .or_else(|_| NaiveDateTime::parse_from_str(&raw, "%Y-%m-%dT%H:%M:%S%.f"))
            .map_err(serde::de::Error::custom)
    }
}

/// Postgres enum backing `admins.role`.
#[allow(dead_code)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, sqlx::Type)]
#[sqlx(type_name = "AdminRole", rename_all = "SCREAMING_SNAKE_CASE")]
#[serde(rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AdminRole {
    Ceo,
    ProjectManager,
    Sales,
    Hr,
}

impl AdminRole {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Ceo => "CEO",
            Self::ProjectManager => "PROJECT_MANAGER",
            Self::Sales => "SALES",
            Self::Hr => "HR",
        }
    }
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Admin {
    pub id: i32,
    pub email: String,
    pub password: String,
    #[sqlx(rename = "firstName")]
    pub first_name: String,
    #[sqlx(rename = "lastName")]
    pub last_name: String,
    #[serde(with = "datetime")]
    #[sqlx(rename = "createdAt")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
    #[sqlx(rename = "darkMode")]
    pub dark_mode: bool,
    pub role: AdminRole,
}

/// Admin representation returned to clients (never includes the password hash).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AdminPublic {
    pub id: i32,
    pub email: String,
    pub first_name: String,
    pub last_name: String,
    pub role: AdminRole,
    pub dark_mode: bool,
    #[serde(with = "datetime")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    pub updated_at: NaiveDateTime,
}

impl From<Admin> for AdminPublic {
    fn from(admin: Admin) -> Self {
        Self {
            id: admin.id,
            email: admin.email,
            first_name: admin.first_name,
            last_name: admin.last_name,
            role: admin.role,
            dark_mode: admin.dark_mode,
            created_at: admin.created_at,
            updated_at: admin.updated_at,
        }
    }
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
#[serde(rename_all = "camelCase")]
pub struct User {
    pub id: i32,
    pub email: String,
    pub password: String,
    #[sqlx(rename = "firstName")]
    pub first_name: String,
    #[sqlx(rename = "lastName")]
    pub last_name: String,
    pub phone: Option<String>,
    #[serde(with = "datetime")]
    #[sqlx(rename = "createdAt")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
    #[sqlx(rename = "darkMode")]
    pub dark_mode: bool,
    #[sqlx(rename = "useCelsius")]
    pub use_celsius: bool,
}

/// User representation returned to clients (never includes the password hash).
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserPublic {
    pub id: i32,
    pub email: String,
    pub first_name: String,
    pub last_name: String,
    pub phone: Option<String>,
    #[serde(with = "datetime")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    pub updated_at: NaiveDateTime,
    pub dark_mode: bool,
    pub use_celsius: bool,
}

impl From<User> for UserPublic {
    fn from(user: User) -> Self {
        Self {
            id: user.id,
            email: user.email,
            first_name: user.first_name,
            last_name: user.last_name,
            phone: user.phone,
            created_at: user.created_at,
            updated_at: user.updated_at,
            dark_mode: user.dark_mode,
            use_celsius: user.use_celsius,
        }
    }
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Wardrobe {
    pub id: i32,
    #[serde(rename = "userId")]
    #[sqlx(rename = "userId")]
    pub user_id: i32,
    pub apparel_name: String,
    pub photo: Option<String>,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub item_type: String,
    pub material: String,
    pub color: String,
    pub season: String,
    pub event: String,
    #[serde(with = "datetime")]
    pub date_added: NaiveDateTime,
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct Device {
    pub id: i32,
    #[serde(rename = "userId")]
    #[sqlx(rename = "userId")]
    pub user_id: i32,
    pub name: String,
    #[serde(rename = "macAddress")]
    #[sqlx(rename = "macAddress")]
    pub mac_address: String,
    #[serde(rename = "batteryLevel")]
    #[sqlx(rename = "batteryLevel")]
    pub battery_level: Option<i32>,
    #[serde(rename = "firmwareVersion")]
    #[sqlx(rename = "firmwareVersion")]
    pub firmware_version: String,
    #[serde(with = "datetime")]
    #[sqlx(rename = "pairedAt")]
    pub paired_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct CalendarEvent {
    pub id: i32,
    #[serde(rename = "userId")]
    #[sqlx(rename = "userId")]
    pub user_id: i32,
    pub title: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    pub item_type: String,
    pub time: Option<String>,
    pub from: Option<String>,
    pub to: Option<String>,
    #[serde(rename = "dateKey")]
    #[sqlx(rename = "dateKey")]
    pub date_key: String,
    #[serde(with = "datetime")]
    #[sqlx(rename = "createdAt")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
}

#[allow(dead_code)]
#[derive(Debug, Clone, Serialize, Deserialize, FromRow)]
pub struct ActivityLog {
    pub id: i32,
    #[serde(rename = "userId")]
    #[sqlx(rename = "userId")]
    pub user_id: i32,
    #[serde(with = "datetime")]
    pub date: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "createdAt")]
    pub created_at: NaiveDateTime,
    #[serde(with = "datetime")]
    #[sqlx(rename = "updatedAt")]
    pub updated_at: NaiveDateTime,
}
