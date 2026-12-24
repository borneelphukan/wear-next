# 09 — AI Stylist

AI lives entirely in the backend (`apps/backend/src/routes/ai.rs`) and is called by the mobile app. The admin never uses AI.

| Item           | Value                                                                 |
| -------------- | --------------------------------------------------------------------- |
| SDK            | None — raw HTTP via `reqwest` to the OpenAI Chat Completions REST API |
| Model          | `gpt-4o-mini` for both chat and vision                                |
| API key        | `OPENAI_API_KEY` via `Config` (`apps/backend/.env`)                   |
| Base URL       | `OPENAI_BASE_URL` (default `https://api.openai.com/v1`)               |
| Auth           | Both routes require the `AuthUser` extractor                          |
| Rate limit     | Global 10 req/min (no AI-specific override)                           |
| Server history | None — the client sends `conversationHistory`                         |

## Routes

| Method | Path                  | Body                                              | Response                                                 |
| ------ | --------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| POST   | `/ai/chat`            | `{ message, conversationHistory?, weatherData? }` | `{ reply, recommendedItems, model, usage }`              |
| POST   | `/ai/analyze-apparel` | `{ image }` — raw base64 (no `data:` prefix)      | `{ apparel_name, type, material, color, season, event }` |

## Chat — `chat()` in `routes/ai.rs`

### 1. Build wardrobe context

Queries the authenticated user's wardrobe:

```sql
SELECT id, apparel_name, type, material, color, season, event, photo
FROM wardrobes
WHERE "userId" = $1
```

Formats each item as a line:

```
- ID: 12 | Name: "Blue Denim Jacket" | Type: Outerwear | Material: Denim | Color: Blue | Season: Autumn
```

If empty: `"The user has no items in their wardrobe yet."`

### 2. Add weather context (optional)

If `weatherData` is provided:

```
Active Weather at user's location (<cityName>):
- Temperature: <n>°C   (or "Unknown")
- Condition: <condition>
```

### 3. System prompt (behavioral contract)

The prompt establishes WearNext AI Stylist, tells it to be concise, reference owned items when possible, consider weather/occasion/trends, and **requires JSON output**:

```json
{
  "reply": "Markdown-ish response, **bold** allowed",
  "recommendedItemIds": [1, 5, 9]
}
```

`recommendedItemIds` must only contain IDs present in the wardrobe list above.

### 4. Call OpenAI

`call_openai` POSTs a JSON body to `{OPENAI_BASE_URL}/chat/completions` with a bearer token:

```json
{
  "model": "gpt-4o-mini",
  "messages": [
    { "role": "system", "content": "<systemPrompt>" },
    "...conversationHistory",
    { "role": "user", "content": "<message>" }
  ],
  "response_format": { "type": "json_object" },
  "max_tokens": 1024,
  "temperature": 0.7
}
```

### 5. Parse and map recommendations

- `serde_json` parses the content.
- `reply = parsed.reply` (fallback: “Sorry, I could not generate a response.”).
- Read `recommendedItemIds`; each entry accepts a number or numeric string (`json_to_i64`), then filter the already-fetched wardrobe items to those IDs.
- If parsing fails, the raw string becomes `reply` and `recommendedItems` stays `[]`.

Return shape:

```json
{
  "reply": "…",
  "recommendedItems": [{ "id": 1, "apparel_name": "…", "...": "…" }],
  "model": "gpt-4o-mini-…",
  "usage": { "prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0 }
}
```

## Apparel Vision — `analyze_apparel()`

### Without an API key

Logs a warning, waits 1.5 s, and returns a simulated result:

```json
{
  "apparel_name": "Simulated Classic Tee",
  "type": "Tops",
  "material": "Cotton",
  "color": "Black",
  "season": "Summer",
  "event": "Casual"
}
```

This is why the app still “works” in demo mode.

### With an API key

Sends a single user message containing:

1. A text prompt with the **exact allowed taxonomy**:
   - type: `Tops | Bottoms | Outerwear | Ethnic | Footwear | Accessories`
   - material: `Cotton | Wool | Polyester | Denim | Leather | Silk | Linen`
   - color: `Black | White | Red | Blue | Green | Yellow | Gray | Brown | Beige`
   - season: `Spring | Summer | Autumn | Winter`
   - event: `Casual | Formal | Party | Ethnic | Sports`
2. An `image_url` content block: `data:image/jpeg;base64,<image>`.

Call params: `response_format: json_object`, `max_tokens: 300`, `temperature: 0.5`.

On any error, returns a neutral fallback (`Classic Tee / Tops / Cotton / White / Summer / Casual`) and logs the error.

> The backend does **not** validate the returned values against the enum lists; it trusts the prompt.

## Mobile Integration

### AI tab (`apps/mobile/components/tabs/AI.tsx`)

- Sends `POST /ai/chat` with:
  ```ts
  { message, conversationHistory: messages, weatherData }
  ```
  (the new user message is excluded from history and sent separately).
- Appends `{ role: 'assistant', content: res.data.reply, recommendedItems: res.data.recommendedItems }`.
- Renders `**bold**` spans for emphasis.
- History is local only: `AsyncStorage["ai_chat_history"]`, cleared via a confirmation modal.
- Quick prompts: “What should I wear today?”, “Suggest a casual outfit”, “Formal event styling tips”, “How to layer for cold weather?”.
- On error, appends a friendly assistant error bubble instead of throwing.

### Dashboard weather blurb (`apps/mobile/app/dashboard.tsx`)

- Once per hour, after fetching weather from Open-Meteo, calls `/ai/chat` with:
  ```json
  {
    "message": "Provide exactly one ultra-short, very witty style recommendation based on today's weather. No labels or greetings.",
    "weatherData": {
      "temperature": 24,
      "condition": "Clear Sky",
      "cityName": "Pune"
    }
  }
  ```
- Takes `reply`, strips quotes, stores it as `aiStatement` and caches it in `dashboard_data_cache`.
- If the AI call fails, uses the local `getAiStatement(temp, code)` fallback (rain/cold/hot/clear branches).

### Apparel auto-tagging

- Camera/library → `FileSystem.readAsStringAsync(uri, { encoding: 'base64' })`.
- `POST /ai/analyze-apparel` with `{ image: <base64> }`.
- Prefills the add-garment drawer with the returned fields and the local photo URI.
- Failure → drawer opens with just the photo, manual fields empty.

## Operational Notes

| Concern          | Behavior                                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ |
| Missing API key  | Vision falls back to a simulation; **chat does not** — `call_openai` returns a `500` because no key is configured. |
| Cost control     | No quotas/caching server-side; every chat call hits OpenAI.                                                        |
| Prompt injection | User message is inserted directly; there is no sanitization.                                                       |
| Image size       | Base64 is sent in JSON under the 50 MB body limit; mobile compresses via picker `quality: 0.8`.                    |
| Persistence      | No chat logs in the database.                                                                                      |
| Streaming        | Not used — responses are returned whole.                                                                           |

## Changing AI Behavior

1. Update `apps/backend/src/routes/ai.rs` (prompt, model, token limits).
2. Keep the JSON contract in sync with `apps/mobile/components/tabs/AI.tsx` (`reply`, `recommendedItems`) and the dashboard blurb (`reply`).
3. If you change the wardrobe taxonomy, update the vision prompt **and** the mobile dropdown lists in `dashboard.tsx`, plus [03](./03-database-schema.md).
4. Update this file.

---

Last verified against: 2026-12-13 (working tree on `main`; `apps/backend/src/routes/ai.rs`, `apps/backend/src/config.rs`, `apps/backend/src/state.rs`, `apps/mobile/components/tabs/AI.tsx`, `apps/mobile/app/dashboard.tsx`, `apps/backend/.env` key presence).

Update trigger:

- Model/provider, prompt contract, endpoint payload, fallback behavior, or mobile AI UI changes.
- The taxonomy in the vision prompt or mobile dropdowns changes.
