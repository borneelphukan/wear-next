//! Generates a [Bruno](https://usebruno.com) API collection from the Axum
//! router declarations.
//!
//! Route discovery is automatic: every `.route("...", get(...).post(...))` in
//! `src/routes/*.rs` becomes a request file. Curated metadata below adds the
//! request body, auth mode, query parameters and post-response scripts (such as
//! capturing a JWT). New routes appear even without metadata; add an entry here
//! to enrich them.
//!
//! Regenerate with `cargo run --bin gen_bruno`; verify with
//! `cargo run --bin gen_bruno -- --check`.

use std::{
    collections::BTreeMap,
    fmt::Write as _,
    fs,
    path::{Path, PathBuf},
};

use anyhow::{Context, Result};

const MANIFEST_DIR: &str = env!("CARGO_MANIFEST_DIR");

/// The Bruno collection lives at the repository root (`<repo>/bruno`), not
/// inside `apps/backend`.
fn collection_dir() -> PathBuf {
    Path::new(MANIFEST_DIR)
        .parent() // apps/
        .and_then(Path::parent) // repo root
        .expect("crate lives in <repo>/apps/backend")
        .join("bruno")
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Method {
    Get,
    Post,
    Put,
    Patch,
    Delete,
}

impl Method {
    fn as_str(self) -> &'static str {
        match self {
            Self::Get => "GET",
            Self::Post => "POST",
            Self::Put => "PUT",
            Self::Patch => "PATCH",
            Self::Delete => "DELETE",
        }
    }

    fn key(self) -> &'static str {
        match self {
            Self::Get => "get",
            Self::Post => "post",
            Self::Put => "put",
            Self::Patch => "patch",
            Self::Delete => "delete",
        }
    }

    fn title(self) -> &'static str {
        match self {
            Self::Get => "GET",
            Self::Post => "POST",
            Self::Put => "PUT",
            Self::Patch => "PATCH",
            Self::Delete => "DELETE",
        }
    }
}

const ALL_METHODS: [Method; 5] = [
    Method::Get,
    Method::Post,
    Method::Put,
    Method::Patch,
    Method::Delete,
];

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Auth {
    None,
    User,
    Admin,
}

#[derive(Debug, Clone)]
struct Meta {
    folder: &'static str,
    name: &'static str,
    auth: Auth,
    order: u32,
    query: Option<&'static str>,
    body: Option<&'static str>,
    script: Option<&'static str>,
}

impl Meta {
    fn new(folder: &'static str, name: &'static str, auth: Auth, order: u32) -> Self {
        Self {
            folder,
            name,
            auth,
            order,
            query: None,
            body: None,
            script: None,
        }
    }

    fn query(mut self, query: &'static str) -> Self {
        self.query = Some(query);
        self
    }

    fn body(mut self, body: &'static str) -> Self {
        self.body = Some(body);
        self
    }

    fn script(mut self, script: &'static str) -> Self {
        self.script = Some(script);
        self
    }
}

#[derive(Debug, Clone)]
struct Endpoint {
    method: Method,
    path: String,
}

fn metadata(method: Method, path: &str) -> Option<Meta> {
    let meta = match (method, path) {
        // --- root ---
        (Method::Get, "/") => Meta::new("Root", "Welcome", Auth::None, 10),

        // --- users ---
        (Method::Post, "/users/register") => Meta::new("Users", "Register", Auth::None, 10)
            .body(USERS_REGISTER)
            .script(USER_TOKEN_SCRIPT),
        (Method::Post, "/users/login") => Meta::new("Users", "Login", Auth::None, 20)
            .body(USERS_LOGIN)
            .script(USER_TOKEN_SCRIPT),
        (Method::Post, "/users/logout") => Meta::new("Users", "Logout", Auth::None, 30),
        (Method::Get, "/users/find/by-email") => {
            Meta::new("Users", "Find by email", Auth::None, 40).query("email={{userEmail}}")
        }
        (Method::Get, "/users/{id}") => Meta::new("Users", "Get profile", Auth::None, 50),
        (Method::Post, "/users/{id}/preferences") => {
            Meta::new("Users", "Update preferences", Auth::None, 60).body(USERS_PREFERENCES)
        }
        (Method::Post, "/users/{id}/profile") => {
            Meta::new("Users", "Update profile", Auth::None, 70).body(USERS_PROFILE)
        }
        (Method::Delete, "/users/{id}") => {
            Meta::new("Users", "Delete account", Auth::None, 80).body(USERS_DELETE)
        }

        // --- wardrobe ---
        (Method::Post, "/wardrobe") => Meta::new("Wardrobe", "Create item", Auth::User, 10)
            .body(WARDROBE_CREATE)
            .script(WARDROBE_ID_SCRIPT),
        (Method::Get, "/wardrobe") => Meta::new("Wardrobe", "List items", Auth::User, 20)
            .query("search=&type=&material=&color=&season="),
        (Method::Get, "/wardrobe/{id}") => Meta::new("Wardrobe", "Get item", Auth::User, 30),
        (Method::Put, "/wardrobe/{id}") => {
            Meta::new("Wardrobe", "Update item", Auth::User, 40).body(WARDROBE_UPDATE)
        }
        (Method::Delete, "/wardrobe/{id}") => Meta::new("Wardrobe", "Delete item", Auth::User, 50),

        // --- calendar events ---
        (Method::Post, "/calendar-events") => {
            Meta::new("Calendar Events", "Create event", Auth::User, 10)
                .body(EVENT_CREATE)
                .script(EVENT_ID_SCRIPT)
        }
        (Method::Get, "/calendar-events") => {
            Meta::new("Calendar Events", "List events", Auth::User, 20).query("dateKey=2026-12-13")
        }
        (Method::Put, "/calendar-events/{id}") => {
            Meta::new("Calendar Events", "Update event", Auth::User, 30).body(EVENT_UPDATE)
        }
        (Method::Delete, "/calendar-events/{id}") => {
            Meta::new("Calendar Events", "Delete event", Auth::User, 40)
        }

        // --- admin auth ---
        (Method::Post, "/admin/auth/register") => {
            Meta::new("Admin Auth", "Register admin", Auth::None, 10)
                .body(ADMIN_REGISTER)
                .script(ADMIN_TOKEN_SCRIPT)
        }
        (Method::Post, "/admin/auth/login") => Meta::new("Admin Auth", "Login", Auth::None, 20)
            .body(ADMIN_LOGIN)
            .script(ADMIN_TOKEN_SCRIPT),

        // --- admin ---
        (Method::Get, "/admin/dashboard/stats") => {
            Meta::new("Admin", "Dashboard stats", Auth::Admin, 10)
        }
        (Method::Get, "/admin/users") => {
            Meta::new("Admin", "List users", Auth::Admin, 20).query("search=&page=1&limit=20")
        }
        (Method::Get, "/admin/users/{id}") => Meta::new("Admin", "User detail", Auth::Admin, 30),
        (Method::Delete, "/admin/users/{id}") => Meta::new("Admin", "Delete user", Auth::Admin, 40),
        (Method::Get, "/admin/wardrobe") => {
            Meta::new("Admin", "List wardrobe", Auth::Admin, 50).query("search=&page=1&limit=20")
        }
        (Method::Get, "/admin/wardrobe/stats") => {
            Meta::new("Admin", "Wardrobe stats", Auth::Admin, 60)
        }
        (Method::Delete, "/admin/wardrobe/{id}") => {
            Meta::new("Admin", "Delete wardrobe item", Auth::Admin, 70)
        }
        (Method::Get, "/admin/events") => {
            Meta::new("Admin", "List events", Auth::Admin, 80).query("search=&page=1&limit=20")
        }
        (Method::Get, "/admin/events/stats") => Meta::new("Admin", "Event stats", Auth::Admin, 90),
        (Method::Delete, "/admin/events/{id}") => {
            Meta::new("Admin", "Delete event", Auth::Admin, 100)
        }
        (Method::Patch, "/admin/settings") => {
            Meta::new("Admin", "Update settings", Auth::Admin, 110).body(ADMIN_SETTINGS)
        }
        (Method::Delete, "/admin/account") => {
            Meta::new("Admin", "Delete account", Auth::Admin, 120)
        }

        // --- ai ---
        (Method::Post, "/ai/chat") => Meta::new("AI", "Chat", Auth::User, 10).body(AI_CHAT),
        (Method::Post, "/ai/analyze-apparel") => {
            Meta::new("AI", "Analyze apparel", Auth::User, 20).body(AI_ANALYZE)
        }

        _ => return None,
    };
    Some(meta)
}

fn folder_rank(folder: &str) -> u8 {
    match folder {
        "Root" => 0,
        "Users" => 1,
        "Wardrobe" => 2,
        "Calendar Events" => 3,
        "Admin Auth" => 4,
        "Admin" => 5,
        "AI" => 6,
        _ => 9,
    }
}

/// Parse every `.route("...", get(...).post(...))` call in the route modules.
fn discover_routes(routes_dir: &Path) -> Result<Vec<Endpoint>> {
    let mut endpoints = Vec::new();
    let mut files: Vec<PathBuf> = fs::read_dir(routes_dir)
        .with_context(|| format!("reading {}", routes_dir.display()))?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| path.extension().and_then(|ext| ext.to_str()) == Some("rs"))
        .collect();
    files.sort();

    for file in files {
        let source =
            fs::read_to_string(&file).with_context(|| format!("reading {}", file.display()))?;
        for (path, methods) in parse_route_calls(&source) {
            for method in methods {
                endpoints.push(Endpoint {
                    method,
                    path: path.clone(),
                });
            }
        }
    }

    endpoints.sort_by(|a, b| {
        let a_meta = metadata(a.method, &a.path);
        let b_meta = metadata(b.method, &b.path);
        let a_folder = a_meta.as_ref().map(|m| m.folder).unwrap_or("Other");
        let b_folder = b_meta.as_ref().map(|m| m.folder).unwrap_or("Other");
        folder_rank(a_folder)
            .cmp(&folder_rank(b_folder))
            .then_with(|| a_folder.cmp(b_folder))
            .then_with(|| {
                a_meta
                    .as_ref()
                    .map(|m| m.order)
                    .unwrap_or(u32::MAX)
                    .cmp(&b_meta.as_ref().map(|m| m.order).unwrap_or(u32::MAX))
            })
            .then_with(|| a.path.cmp(&b.path))
            .then_with(|| a.method.as_str().cmp(b.method.as_str()))
    });

    Ok(endpoints)
}

fn parse_route_calls(source: &str) -> Vec<(String, Vec<Method>)> {
    let mut routes = Vec::new();
    let mut cursor = 0;

    while let Some(rel) = source[cursor..].find(".route(") {
        let open = cursor + rel + ".route(".len() - 1; // index of '('
        let Some(close) = matching_paren(source, open) else {
            break;
        };
        let call = &source[open + 1..close];

        if let Some(path) = first_string_literal(call) {
            let mut methods: Vec<Method> = Vec::new();
            for method in ALL_METHODS {
                if contains_call(call, method.key()) {
                    methods.push(method);
                }
            }
            if !methods.is_empty() {
                routes.push((path.to_string(), methods));
            }
        }

        cursor = close + 1;
    }

    routes
}

fn matching_paren(source: &str, open: usize) -> Option<usize> {
    let bytes = source.as_bytes();
    let mut depth = 0i32;
    for (offset, byte) in bytes.iter().enumerate().skip(open) {
        match byte {
            b'(' => depth += 1,
            b')' => {
                depth -= 1;
                if depth == 0 {
                    return Some(offset);
                }
            }
            _ => {}
        }
    }
    None
}

fn first_string_literal(source: &str) -> Option<&str> {
    let start = source.find('"')?;
    let rest = &source[start + 1..];
    let end = rest.find('"')?;
    Some(&rest[..end])
}

/// True when `source` contains `name(` not preceded by an identifier character
/// (so `get(` matches, while `forget(` and `get_items(` do not).
fn contains_call(source: &str, name: &str) -> bool {
    let needle = format!("{name}(");
    let mut from = 0;
    while let Some(rel) = source[from..].find(&needle) {
        let index = from + rel;
        let preceded_by_ident = index > 0
            && source[..index]
                .chars()
                .next_back()
                .is_some_and(|ch| ch.is_alphanumeric() || ch == '_');
        if !preceded_by_ident {
            return true;
        }
        from = index + needle.len();
    }
    false
}

fn replace_path_params(path: &str) -> String {
    let variable = if path.starts_with("/admin/wardrobe/") || path.starts_with("/wardrobe/") {
        "wardrobeId"
    } else if path.starts_with("/admin/events/") || path.starts_with("/calendar-events/") {
        "eventId"
    } else {
        "userId"
    };
    path.replace("{id}", &format!("{{{{{variable}}}}}"))
}

fn folder_file(folder: &str) -> String {
    format!("meta {{\n  name: {folder}\n}}\n")
}

fn request_file(endpoint: &Endpoint, meta: &Meta, seq: u32) -> String {
    let mut out = String::new();

    let _ = writeln!(out, "meta {{");
    let _ = writeln!(out, "  name: {}", meta.name);
    let _ = writeln!(out, "  type: http");
    let _ = writeln!(out, "  seq: {seq}");
    let _ = writeln!(out, "}}\n");

    let mut url = replace_path_params(&endpoint.path);
    if let Some(query) = meta.query {
        let _ = write!(url, "?{query}");
    }

    let body_mode = if meta.body.is_some() { "json" } else { "none" };
    let auth_mode = match meta.auth {
        Auth::None => "none",
        Auth::User | Auth::Admin => "bearer",
    };

    let _ = writeln!(out, "{} {{", endpoint.method.key());
    let _ = writeln!(out, "  url: {{{{baseUrl}}}}{url}");
    let _ = writeln!(out, "  body: {body_mode}");
    let _ = writeln!(out, "  auth: {auth_mode}");
    let _ = writeln!(out, "}}\n");

    if meta.auth != Auth::None {
        let token = match meta.auth {
            Auth::Admin => "{{adminToken}}",
            _ => "{{token}}",
        };
        let _ = writeln!(out, "auth:bearer {{");
        let _ = writeln!(out, "  token: {token}");
        let _ = writeln!(out, "}}\n");
    }

    if let Some(body) = meta.body {
        let _ = writeln!(out, "headers {{");
        let _ = writeln!(out, "  Content-Type: application/json");
        let _ = writeln!(out, "}}\n");

        let _ = writeln!(out, "body:json {{");
        for line in body.lines() {
            let _ = writeln!(out, "  {line}");
        }
        let _ = writeln!(out, "}}\n");
    }

    if let Some(script) = meta.script {
        let _ = writeln!(out, "script:post-response {{");
        for line in script.lines() {
            let _ = writeln!(out, "  {line}");
        }
        let _ = writeln!(out, "}}\n");
    }

    out
}

fn unknown_meta(endpoint: &Endpoint, index: u32) -> Meta {
    let folder = match endpoint.path.split('/').nth(1).unwrap_or("other") {
        "" => "Root",
        "users" => "Users",
        "wardrobe" => "Wardrobe",
        "calendar-events" => "Calendar Events",
        "ai" => "AI",
        "admin" if endpoint.path.starts_with("/admin/auth") => "Admin Auth",
        "admin" => "Admin",
        _ => "Other",
    };
    let mut meta = Meta::new(folder, "Auto-discovered endpoint", Auth::None, 1000 + index);
    meta.body = None;
    meta
}

fn collection_name() -> &'static str {
    "WearNext API"
}

/// Build the full collection as `relative path -> file contents`.
pub fn render_collection() -> Result<BTreeMap<String, String>> {
    let routes_dir = Path::new(MANIFEST_DIR).join("src/routes");
    let endpoints = discover_routes(&routes_dir)?;

    let mut files: BTreeMap<String, String> = BTreeMap::new();
    files.insert(
        "bruno.json".to_string(),
        format!(
            "{{\n  \"version\": \"1\",\n  \"name\": \"{}\",\n  \"type\": \"collection\",\n  \"ignore\": [\"node_modules\", \".git\"]\n}}\n",
            collection_name()
        ),
    );
    // Collection-level variables apply to every request without needing an
    // environment selected, so `{{baseUrl}}` always resolves.
    files.insert("collection.bru".to_string(), COLLECTION_VARS.to_string());
    files.insert(
        "environments/Local.bru".to_string(),
        ENVIRONMENT.to_string(),
    );
    files.insert("README.md".to_string(), COLLECTION_README.to_string());

    let mut seq_by_folder: BTreeMap<&'static str, u32> = BTreeMap::new();
    let mut folders_written: Vec<&'static str> = Vec::new();

    for (index, endpoint) in endpoints.iter().enumerate() {
        let meta = metadata(endpoint.method, &endpoint.path)
            .unwrap_or_else(|| unknown_meta(endpoint, index as u32));
        let folder = meta.folder;

        if !folders_written.contains(&folder) {
            files.insert(format!("{folder}/folder.bru"), folder_file(folder));
            folders_written.push(folder);
        }

        let seq = seq_by_folder.entry(folder).or_insert(0);
        *seq += 1;

        let mut filename = format!(
            "{}/{} {}.bru",
            folder,
            endpoint.method.title(),
            sanitize(meta.name)
        );
        // Defensive: avoid clobbering if two entries share a method + name.
        if files.contains_key(&filename) {
            filename = format!(
                "{}/{} {} ({}) {}.bru",
                folder,
                endpoint.method.title(),
                sanitize(meta.name),
                endpoint.path,
                *seq
            )
            .replace('/', "-")
            .replace(['{', '}'], "");
        }

        files.insert(filename, request_file(endpoint, &meta, *seq));
    }

    Ok(files)
}

fn sanitize(name: &str) -> String {
    name.replace(['/', '\\', ':'], "-")
}

/// Write the generated collection, replacing anything previously generated.
pub fn write_collection() -> Result<PathBuf> {
    let out_dir = collection_dir();
    let files = render_collection()?;

    if out_dir.exists() {
        fs::remove_dir_all(&out_dir).with_context(|| format!("cleaning {}", out_dir.display()))?;
    }

    for (relative, contents) in files {
        let path = out_dir.join(relative);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).with_context(|| format!("creating {}", parent.display()))?;
        }
        fs::write(&path, contents).with_context(|| format!("writing {}", path.display()))?;
    }

    Ok(out_dir)
}

/// Compare the on-disk collection with what the router would generate.
/// Returns a list of human-readable problems (empty means up to date).
pub fn check_collection() -> Result<Vec<String>> {
    let out_dir = collection_dir();
    let expected = render_collection()?;
    let mut problems = Vec::new();

    for (relative, contents) in &expected {
        let path = out_dir.join(relative);
        match fs::read_to_string(&path) {
            Ok(actual) if &actual == contents => {}
            Ok(_) => problems.push(format!("outdated: bruno/{relative}")),
            Err(_) => problems.push(format!("missing:  bruno/{relative}")),
        }
    }

    let existing = collect_files(&out_dir)?;
    for relative in existing {
        if !expected.contains_key(&relative) {
            problems.push(format!("stale:    bruno/{relative}"));
        }
    }

    Ok(problems)
}

fn collect_files(dir: &Path) -> Result<Vec<String>> {
    let mut files = Vec::new();
    if !dir.exists() {
        return Ok(files);
    }
    collect_files_inner(dir, dir, &mut files)?;
    files.sort();
    Ok(files)
}

fn collect_files_inner(root: &Path, dir: &Path, files: &mut Vec<String>) -> Result<()> {
    for entry in fs::read_dir(dir).with_context(|| format!("reading {}", dir.display()))? {
        let entry = entry?;
        let path = entry.path();
        if path.is_dir() {
            collect_files_inner(root, &path, files)?;
        } else if let Ok(relative) = path.strip_prefix(root) {
            files.push(relative.to_string_lossy().replace('\\', "/"));
        }
    }
    Ok(())
}

const USER_TOKEN_SCRIPT: &str = r#"const token = res.body && res.body.accessToken;
const user = (res.body && res.body.user) || {};
if (token) {
  bru.setVar("token", token);
  try { bru.setEnvVar("token", token); } catch (e) {}
}
if (user.id !== undefined && user.id !== null) {
  bru.setVar("userId", user.id);
  try { bru.setEnvVar("userId", user.id); } catch (e) {}
}
if (user.email) {
  bru.setVar("userEmail", user.email);
  try { bru.setEnvVar("userEmail", user.email); } catch (e) {}
}"#;

const ADMIN_TOKEN_SCRIPT: &str = r#"const token = res.body && res.body.accessToken;
if (token) {
  bru.setVar("adminToken", token);
  try { bru.setEnvVar("adminToken", token); } catch (e) {}
}"#;

const WARDROBE_ID_SCRIPT: &str = r#"if (res.body && res.body.id) {
  bru.setVar("wardrobeId", res.body.id);
  try { bru.setEnvVar("wardrobeId", res.body.id); } catch (e) {}
}"#;

const EVENT_ID_SCRIPT: &str = r#"if (res.body && res.body.id) {
  bru.setVar("eventId", res.body.id);
  try { bru.setEnvVar("eventId", res.body.id); } catch (e) {}
}"#;

const USERS_REGISTER: &str = r#"{
  "email": "user@example.com",
  "password": "secret123",
  "firstName": "Ada",
  "lastName": "Lovelace",
  "phone": "+15551234567"
}"#;

const USERS_LOGIN: &str = r#"{
  "email": "user@example.com",
  "password": "secret123"
}"#;

const USERS_PREFERENCES: &str = r#"{
  "useCelsius": false,
  "darkMode": true
}"#;

const USERS_PROFILE: &str = r#"{
  "firstName": "Ada",
  "lastName": "Lovelace",
  "email": "user@example.com",
  "phone": "+15551234567"
}"#;

const USERS_DELETE: &str = r#"{
  "password": "secret123"
}"#;

const WARDROBE_CREATE: &str = r#"{
  "apparel_name": "Blue Denim Jacket",
  "photo": null,
  "type": "Outerwear",
  "material": "Denim",
  "color": "Blue",
  "season": "Winter",
  "event": "Casual"
}"#;

const WARDROBE_UPDATE: &str = r#"{
  "apparel_name": "Updated Denim Jacket",
  "season": "Autumn"
}"#;

const EVENT_CREATE: &str = r#"{
  "title": "Morning Standup",
  "type": "Work",
  "time": "09:00",
  "from": "09:00",
  "to": "09:30",
  "dateKey": "2026-12-13"
}"#;

const EVENT_UPDATE: &str = r#"{
  "title": "Updated Standup",
  "time": "09:15"
}"#;

const ADMIN_REGISTER: &str = r#"{
  "email": "admin@example.com",
  "password": "admin123456",
  "firstName": "Admin",
  "lastName": "User"
}"#;

const ADMIN_LOGIN: &str = r#"{
  "email": "admin@wearnext.com",
  "password": "admin123456"
}"#;

const ADMIN_SETTINGS: &str = r#"{
  "darkMode": true,
  "role": "PROJECT_MANAGER"
}"#;

const AI_CHAT: &str = r#"{
  "message": "What should I wear today?",
  "conversationHistory": [],
  "weatherData": {
    "temperature": 18,
    "condition": "Sunny",
    "cityName": "London"
  }
}"#;

const AI_ANALYZE: &str = r#"{
  "image": "<paste-base64-encoded-image-here>"
}"#;

const COLLECTION_VARS: &str = r#"vars:pre-request {
  baseUrl: http://localhost:4000
  token: 
  adminToken: 
  userId: 1
  wardrobeId: 1
  eventId: 1
  userEmail: user@example.com
}
"#;

const ENVIRONMENT: &str = r#"vars {
  baseUrl: http://localhost:4000
  token: 
  adminToken: 
  userId: 1
  wardrobeId: 1
  eventId: 1
  userEmail: user@example.com
}
"#;

const COLLECTION_README: &str = r#"# WearNext API — Bruno collection

This directory is **generated**. Do not edit the `.bru` files by hand; run:

```sh
# from the repository root
cargo run --manifest-path apps/backend/Cargo.toml --bin gen_bruno
cargo run --manifest-path apps/backend/Cargo.toml --bin gen_bruno -- --check
```

Every `.route(...)` in the Axum router becomes a request. Bodies, auth and
post-response scripts come from the metadata table in `src/bruno.rs`. New
routes are picked up automatically; add a metadata entry there to give them a
body, auth mode or token-capture script.

## Using it

1. Open Bruno → **Open Collection** → select this `bruno/` folder.
2. `baseUrl` and token/id variables are defined at the collection level
   (`collection.bru`), so requests work even without selecting an environment.
   Default API: `http://localhost:4000`.
3. (Optional) Select the `Local` environment to override values per-environment.
4. Run **Admin Auth → Login** or **Users → Login** first. The post-response
   script automatically stores the token (`adminToken` / `token`) and IDs as
   runtime variables (and also into the selected environment when one is
   selected). Protected requests then use the stored token automatically.
5. Run the protected requests.

Path parameters use variables: `{{userId}}`, `{{wardrobeId}}`, `{{eventId}}`.
"#;
