use axum::{extract::State, routing::post, Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sqlx::FromRow;

use crate::{
    auth::extractors::AuthUser,
    error::{AppError, AppResult},
    state::AppState,
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/ai/chat", post(chat))
        .route("/ai/analyze-apparel", post(analyze_apparel))
}

/// The subset of a wardrobe row the AI service exposes/recommends, matching the
/// original service's select (no timestamps, no `userId`).
#[derive(Debug, Clone, Serialize, FromRow)]
struct WardrobeContext {
    id: i32,
    apparel_name: String,
    #[sqlx(rename = "type")]
    #[serde(rename = "type")]
    item_type: String,
    material: String,
    color: String,
    season: String,
    event: String,
    photo: Option<String>,
}

#[derive(Debug, Clone, Deserialize, Serialize)]
struct ChatMessage {
    role: String,
    content: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WeatherData {
    #[serde(default)]
    temperature: Option<f64>,
    #[serde(default)]
    condition: String,
    #[serde(default)]
    city_name: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ChatBody {
    message: String,
    #[serde(default)]
    conversation_history: Vec<ChatMessage>,
    #[serde(default)]
    weather_data: Option<WeatherData>,
}

#[derive(Debug, Deserialize)]
struct AnalyzeBody {
    image: String,
}

/// POST /ai/chat
async fn chat(
    user: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<ChatBody>,
) -> AppResult<Json<Value>> {
    let wardrobe: Vec<WardrobeContext> = sqlx::query_as(
        r#"
        SELECT id, apparel_name, type, material, color, season, event, photo
        FROM wardrobes
        WHERE "userId" = $1
        "#,
    )
    .bind(user.sub)
    .fetch_all(&state.pool)
    .await
    .map_err(|err| AppError::Internal(err.into()))?;

    let wardrobe_summary = if wardrobe.is_empty() {
        "The user has no items in their wardrobe yet.".to_string()
    } else {
        wardrobe
            .iter()
            .map(|item| {
                format!(
                    "- ID: {} | Name: \"{}\" | Type: {} | Material: {} | Color: {} | Season: {}",
                    item.id,
                    item.apparel_name,
                    item.item_type,
                    item.material,
                    item.color,
                    item.season
                )
            })
            .collect::<Vec<_>>()
            .join("\n")
    };

    let weather_context = match &body.weather_data {
        Some(weather) => {
            let city = non_empty_or(&weather.city_name, "Unknown");
            let temperature = weather
                .temperature
                .map(|value| format!("{value}°C"))
                .unwrap_or_else(|| "Unknown".to_string());
            let condition = non_empty_or(&weather.condition, "Unknown");
            format!(
                "\nActive Weather at user's location ({city}):\n- Temperature: {temperature}\n- Condition: {condition}\n"
            )
        }
        None => String::new(),
    };

    let system_prompt = format!(
        "You are WearNext AI Stylist — a premium, knowledgeable fashion assistant embedded in a personal wardrobe management app. You help users decide what to wear based on weather, occasion, trends, and their existing wardrobe.

{weather_context}
Here is the user's current wardrobe inventory:
{wardrobe_summary}

Guidelines:
- Be concise but helpful. Give actionable outfit suggestions.
- When possible, reference items from the user's wardrobe.
- Consider weather, occasion, and current fashion trends.
- If you recommend items the user doesn't own, mention they could add them to their wardrobe.
- Keep responses conversational and stylish. Use fashion terminology naturally.
- Format responses with clear structure when suggesting outfits.
- CRITICAL: You MUST respond with a valid JSON object matching the following structure:
{{
  \"reply\": \"Your stylish response message here. You can use markdown bold like **item name** for emphasis.\",
  \"recommendedItemIds\": [comma-separated list of item IDs recommended from the user's wardrobe above. Only include IDs of items that are explicitly in the wardrobe list above.]
}}"
    );

    let mut messages = vec![json!({ "role": "system", "content": system_prompt })];
    for message in &body.conversation_history {
        messages.push(json!({ "role": message.role, "content": message.content }));
    }
    messages.push(json!({ "role": "user", "content": body.message }));

    let payload = json!({
        "model": "gpt-4o-mini",
        "messages": messages,
        "response_format": { "type": "json_object" },
        "max_tokens": 1024,
        "temperature": 0.7
    });

    let completion = call_openai(&state, &payload).await?;

    let raw_response = completion
        .pointer("/choices/0/message/content")
        .and_then(Value::as_str)
        .unwrap_or("{}")
        .to_string();

    let mut reply = "Sorry, I could not generate a response.".to_string();
    let mut recommended_items: Vec<WardrobeContext> = Vec::new();

    match serde_json::from_str::<Value>(&raw_response) {
        Ok(parsed) => {
            if let Some(value) = parsed.get("reply").and_then(Value::as_str) {
                reply = value.to_string();
            }
            if let Some(ids) = parsed.get("recommendedItemIds").and_then(Value::as_array) {
                let ids: Vec<i64> = ids.iter().filter_map(json_to_i64).collect();
                recommended_items = wardrobe
                    .iter()
                    .filter(|item| ids.contains(&(item.id as i64)))
                    .cloned()
                    .collect();
            }
        }
        Err(_) => {
            // Match Nest: an unparseable completion is returned verbatim.
            reply = raw_response;
        }
    }

    Ok(Json(json!({
        "reply": reply,
        "recommendedItems": recommended_items,
        "model": completion.get("model").cloned().unwrap_or(Value::Null),
        "usage": completion.get("usage").cloned().unwrap_or(Value::Null),
    })))
}

/// POST /ai/analyze-apparel
async fn analyze_apparel(
    _user: AuthUser,
    State(state): State<AppState>,
    Json(body): Json<AnalyzeBody>,
) -> AppResult<Json<Value>> {
    if state.config.openai_api_key.is_none() {
        tracing::warn!(
            "OPENAI_API_KEY is not configured. Using high-fidelity simulated analysis fallback."
        );
        tokio::time::sleep(std::time::Duration::from_millis(1500)).await;
        return Ok(Json(json!({
            "apparel_name": "Simulated Classic Tee",
            "type": "Tops",
            "material": "Cotton",
            "color": "Black",
            "season": "Summer",
            "event": "Casual",
        })));
    }

    let payload = json!({
        "model": "gpt-4o-mini",
        "messages": [{
            "role": "user",
            "content": [
                {
                    "type": "text",
                    "text": "Analyze this clothing item image and classify it. You MUST respond with a valid JSON object matching this schema:\n{\n  \"apparel_name\": \"A stylish, specific name for this item (e.g. 'Blue Denim Jacket')\",\n  \"type\": \"Tops\" | \"Bottoms\" | \"Outerwear\" | \"Ethnic\" | \"Footwear\" | \"Accessories\",\n  \"material\": \"Cotton\" | \"Wool\" | \"Polyester\" | \"Denim\" | \"Leather\" | \"Silk\" | \"Linen\",\n  \"color\": \"Black\" | \"White\" | \"Red\" | \"Blue\" | \"Green\" | \"Yellow\" | \"Gray\" | \"Brown\" | \"Beige\",\n  \"season\": \"Spring\" | \"Summer\" | \"Autumn\" | \"Winter\",\n  \"event\": \"Casual\" | \"Formal\" | \"Party\" | \"Ethnic\" | \"Sports\"\n}\nOnly choose from the exact allowed values listed above. If you are unsure, make your best guess based on the image."
                },
                {
                    "type": "image_url",
                    "image_url": { "url": format!("data:image/jpeg;base64,{}", body.image) }
                }
            ]
        }],
        "response_format": { "type": "json_object" },
        "max_tokens": 300,
        "temperature": 0.5
    });

    let result = call_openai(&state, &payload).await.and_then(|completion| {
        let content = completion
            .pointer("/choices/0/message/content")
            .and_then(Value::as_str)
            .unwrap_or("{}");
        serde_json::from_str::<Value>(content).map_err(|err| AppError::Internal(err.into()))
    });

    match result {
        Ok(parsed) => Ok(Json(parsed)),
        Err(err) => {
            tracing::error!(error = %err, "failed to analyze apparel via OpenAI vision");
            Ok(Json(json!({
                "apparel_name": "Classic Tee",
                "type": "Tops",
                "material": "Cotton",
                "color": "White",
                "season": "Summer",
                "event": "Casual",
            })))
        }
    }
}

async fn call_openai(state: &AppState, payload: &Value) -> AppResult<Value> {
    let api_key =
        state.config.openai_api_key.as_deref().ok_or_else(|| {
            AppError::Internal(anyhow::anyhow!("OPENAI_API_KEY is not configured"))
        })?;

    let url = format!(
        "{}/chat/completions",
        state.config.openai_base_url.trim_end_matches('/')
    );

    let response = state
        .http
        .post(&url)
        .bearer_auth(api_key)
        .json(payload)
        .send()
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|err| AppError::Internal(err.into()))?;

    if !status.is_success() {
        return Err(AppError::Internal(anyhow::anyhow!(
            "OpenAI request failed with {status}: {body}"
        )));
    }

    serde_json::from_str::<Value>(&body).map_err(|err| AppError::Internal(err.into()))
}

fn non_empty_or<'a>(value: &'a str, fallback: &'a str) -> &'a str {
    if value.is_empty() {
        fallback
    } else {
        value
    }
}

/// Mirrors JavaScript `Number(id)`: accept numbers and numeric strings.
fn json_to_i64(value: &Value) -> Option<i64> {
    value
        .as_i64()
        .or_else(|| value.as_f64().map(|number| number as i64))
        .or_else(|| value.as_str().and_then(|text| text.trim().parse().ok()))
}
