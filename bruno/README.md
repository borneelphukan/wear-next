# WearNext API — Bruno collection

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
