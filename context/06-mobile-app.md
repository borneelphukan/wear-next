# 06 — Mobile App

Location: `apps/mobile` · npm name: `mobile` · Stack: **Expo 54, expo-router 6, React Native 0.81, React 19, NativeWind 4, TypeScript**. This is the consumer-facing WearNext app.

## Run & Platform

| Command                             | Effect                               |
| ----------------------------------- | ------------------------------------ |
| `corepack pnpm --filter mobile dev` | `expo start --clear` (Metro on 8081) |
| `… start`                           | `expo start`                         |
| `… android` / `ios` / `web`         | `expo start --android/--ios/--web`   |
| `… lint`                            | `expo lint`                          |

Expo config (`app.json`): name `WearNext`, slug `wear-next`, scheme `wearnextmobile`, new architecture enabled, typed routes + React Compiler experiments, static web output.

## File Structure

```
apps/mobile/
├── app/
│   ├── _layout.tsx        Stack: index → login → dashboard (headers hidden)
│   ├── index.tsx          fake splash + session redirect
│   ├── login.tsx          welcome → login | register
│   └── dashboard.tsx      main screen / state orchestrator (~973 lines)
├── api/axiosInstance.ts   backend base URL + auth interceptors
├── components/
│   ├── layout/Navbar.tsx  bottom tab bar
│   ├── tabs/Home.tsx      weather greeting, outfit card, agenda
│   ├── tabs/Wardrobe.tsx  garment grid + search/filter
│   ├── tabs/Calendar.tsx  month & day views
│   ├── tabs/AI.tsx        stylist chat
│   ├── tabs/Settings.tsx  profile, preferences, deletion
│   ├── BottomDrawer.tsx   generic animated form drawer
│   ├── ConfirmationModal.tsx
│   └── SharedIcons.tsx
├── assets/                icons, splash, images
├── babel.config.js        babel-preset-expo (nativewind jsxImportSource) + nativewind/babel + reanimated
├── metro.config.js        monorepo watchFolders, nodeModulesPaths, single react/react-native
├── tailwind.config.js     NativeWind preset + brand palette
├── global.css             Tailwind directives
└── app.json
```

## Startup Flow (`app/index.tsx`)

1. Renders a black splash with the wordmark, a spinner, and a progress bar.
2. Progress ticks +10 every 150 ms to 100%, then 300 ms later hides the splash. This is cosmetic — it does not wait on network.
3. Reads `AsyncStorage["userSession"]`.
4. If a session exists → `Redirect /dashboard` with `firstName` + `email` params.
5. Otherwise → `Redirect /login`.

## Auth Flow (`app/login.tsx`)

Three local steps (`authStep`): `welcome`, `login`, `register`.

| Step       | UI                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------------------------------- |
| `welcome`  | Logo, tagline, “Continue with Google” (no handler), email CTA, sign-up link, “Forgot Password?” (no handler), terms |
| `login`    | Email + password, blue **Sign In** button                                                                           |
| `register` | First name, last name, phone (optional), email, password, **Sign Up** button                                        |

Validation uses `@wear-next/shared`:

```ts
const result = loginSchema.safeParse({ email, password });
const result = registerSchema.safeParse({
  firstName,
  lastName,
  email,
  password,
  phone: phone || undefined,
});
```

Failures are shown with `Alert.alert('Validation Error', …)`.

API calls:

- `POST /users/login` → `{ user, accessToken }`
- `POST /users/register` → `{ user, accessToken }`

On success it writes `AsyncStorage["userSession"]`:

```json
{ "id": 1, "firstName": "…", "email": "…", "token": "…" }
```

and `router.replace({ pathname: "/dashboard", params: { id, firstName, email } })`.

> The Google button and “Forgot Password?” are visual placeholders — neither has an `onPress` handler.

## Dashboard Orchestrator (`app/dashboard.tsx`)

### State owned here

| State group        | Variables                                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Identity/profile   | `userId`, `email`, `userFirstName`, `userLastName`, `userPhone`                                                   |
| Preferences        | `useCelsius`, `darkMode`                                                                                          |
| Tabs               | `activeTab: 'home' \| 'wardrobe' \| 'calendar' \| 'ai' \| 'settings'`                                             |
| Wardrobe cache     | `wardrobeItems`, `refreshTrigger`, `searchQuery`, `ethnicOnly`, `selectedFilter`                                  |
| Calendar           | `userEvents`, `selectedCalendarDay`, `currentCalendarDate`, `editingEvent`, `selectedEvent`                       |
| Weather / AI blurb | `temperature`, `weatherCode`, `cityName`, `weatherLoading`, `aiStatement`                                         |
| Drawers/modals     | `isAddDrawerVisible`, `isEditProfileDrawerVisible`, `isAddEventDrawerVisible`, `isProcessingImage`, `sidebarOpen` |
| AI                 | `aiQuery`                                                                                                         |

It animates a custom left sidebar (`Animated` + `sidebarAnim`), computes the calendar grid and `dateKey` values, derives the “active outfit” from wardrobe photos, and injects inline theme colors (`themeBg`, `themeSurface`, `themeText`, `themeBorder`) on top of NativeWind classes.

### Session hydration

On mount:

1. Reads `userSession`; recovers `id`, `email`, `firstName`.
2. If `id` exists → `GET /users/:id`.
3. Else if only `email` → `GET /users/find/by-email?email=…`, then patches `id` back into `userSession` (legacy repair).
4. Applies `firstName`, `lastName`, `phone`, `useCelsius`, `darkMode` from the server.

### Weather + AI statement

1. Reads `AsyncStorage["dashboard_data_cache"]`. If `hourKey` matches the current `YYYY-M-D-H`, reuses it.
2. Otherwise requests `expo-location` foreground permission and current position.
3. Reverse-geocodes to a city (`reverseGeocodeAsync`).
4. Fetches Open-Meteo directly:
   `https://api.open-meteo.com/v1/forecast?latitude=…&longitude=…&current=temperature_2m,weather_code&timezone=auto`
5. Calls `POST /ai/chat` for a one-line style recommendation with `weatherData`.
6. Falls back to a locally computed statement (`getAiStatement`) if the AI call fails.
7. Writes the hourly cache entry `{ hourKey, temp, code, city, statement }`.

If permission is denied, weather is skipped (no coordinates) and the app still renders.

### Wardrobe / event data

- On mount and whenever `refreshTrigger` changes: parallel `GET /wardrobe` + `GET /calendar-events`.
- `refreshTrigger` is incremented after add/update/delete to refetch.

### Add / edit flows

| Flow             | Trigger                                   | API                                                   |
| ---------------- | ----------------------------------------- | ----------------------------------------------------- |
| Add garment      | “+” FAB on Wardrobe tab → picker → drawer | `POST /wardrobe`                                      |
| Auto-tag photo   | Camera/library selection                  | `POST /ai/analyze-apparel` with base64 image          |
| Add/update event | Calendar “add” or tap existing event      | `POST /calendar-events` or `PUT /calendar-events/:id` |
| Delete event     | Drawer delete                             | `DELETE /calendar-events/:id`                         |
| Update profile   | Settings → Edit Profile                   | `POST /users/:id/profile`                             |
| Preferences      | Settings switches                         | `POST /users/:id/preferences`                         |
| Delete account   | Settings → password-confirmed modal       | `DELETE /users/:id` with `{ password }`               |
| Logout           | Sidebar “Sign Out”                        | clear `userSession`, `router.replace('/login')`       |

Image handling: `expo-image-picker` (camera/library), `expo-file-system.readAsStringAsync(uri, { encoding: 'base64' })`, then the analyzer. On success, the returned fields prefill the add drawer; on failure, the photo is kept and the drawer opens for manual entry.

## Tabs

### Home (`components/tabs/Home.tsx`)

- Time-based greeting (`Good Morning/Afternoon/Evening`), user first name, weather line.
- Converts temperature to °F when `useCelsius` is false.
- Renders `activeOutfit.subtext` with `**bold**` markdown-ish parsing.
- Outfit card with top/bottom/shoes/accessory images derived from wardrobe items by type; prefers items whose `event` matches the selected event type, otherwise the first item of that type, otherwise a placeholder URL.
- Shuffle button cycles through today's events.
- Today's agenda list; “connect calendar” banner when `isCalendarConnected` is false (currently hardcoded false).

### Wardrobe (`components/tabs/Wardrobe.tsx`)

- Fetches `GET /wardrobe` when `refreshTrigger` changes.
- Search by `apparel_name`; “ethnic only” toggle; category chips with counts (Tops/Bottoms/Outerwear/Ethnic/Footwear/Accessories).
- Collapsible sections; filter selector for color/material/season with option lists.
- Empty/loading states; garment cards show image (or fallback), name, metadata.

### Calendar (`components/tabs/Calendar.tsx`)

- `viewMode: 'month' | 'day'`.
- Month header with prev/next, weekday grid built from `weeks` passed by the dashboard.
- Selected day highlighted; event list for the selected day.
- “Sync calendar” banner (visual only).
- Add/edit triggers `onAddEvent(event?)`, which opens the drawer in `dashboard.tsx`.
- Day view lists events and a tip card.

### AI (`components/tabs/AI.tsx`)

- Chat UI with message bubbles; user right, assistant left.
- Quick prompts: “What should I wear today?”, “Suggest a casual outfit”, “Formal event styling tips”, “How to layer for cold weather?”.
- `POST /ai/chat` with `{ message, conversationHistory: messages, weatherData }`.
- Renders `reply` and any `recommendedItems` as cards.
- History persisted in `AsyncStorage["ai_chat_history"]`; clear button opens `ConfirmationModal`.
- Errors produce a friendly assistant message.

### Settings (`components/tabs/Settings.tsx`)

- Avatar header with initials and name/email.
- Profile card + “Edit Profile” → `BottomDrawer`.
- Toggles list:
  - Push Notifications — **local state only**, not persisted.
  - Use Celsius — `POST /users/:id/preferences`.
  - Dark Mode — `POST /users/:id/preferences`; dashboard calls NativeWind `setColorScheme`.
- Delete-account modal: confirm step → password step → `handleDeleteAccount(password)`.
- Uses `Switch` from `@wear-next/ui-native`.

## Bottom Drawer (`components/BottomDrawer.tsx`)

A reusable animated slide-up form. Field types:

| Type       | Widget                                                 |
| ---------- | ------------------------------------------------------ |
| `text`     | `TextInput`                                            |
| `email`    | `TextInput` keyboard email                             |
| `phone`    | `TextInput` phone pad                                  |
| `dropdown` | Selectable option list                                 |
| `image`    | Image picker button + preview                          |
| `time`     | Time picker (`@react-native-community/datetimepicker`) |

Supports `initialValues`, `halfWidth`, `required`, `icon`, `onSubmit(values)`, optional `onDelete`, `headerSubmit`, and a submit label. Used for add garment, edit profile, add/edit event.

## Networking (`api/axiosInstance.ts`)

```ts
const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.0.164:8081"
baseURL = hostUri
  ? `http://${hostUri.split(":")[0]}:4000`
  : "http://localhost:4000";
timeout = 10000;
```

Request interceptor reads `AsyncStorage["userSession"]` and sets:

- `Authorization: Bearer <token>`
- `x-user-email: <email>` (the backend guard's fallback)

Response interceptor logs 401 (“Unauthorized…”) and 429 (“Rate limit exceeded”) but does not redirect or retry.

## Local Storage Keys

| Key                    | Owner             | Contents                                        |
| ---------------------- | ----------------- | ----------------------------------------------- |
| `userSession`          | login + dashboard | `{ id, firstName, lastName?, email, token }`    |
| `dashboard_data_cache` | dashboard         | `{ hourKey, temp, code, city, statement }`      |
| `ai_chat_history`      | AI tab            | array of `{ role, content, recommendedItems? }` |

There is no global state library (no Redux/Zustand/React Query). All shared mobile state lives in `dashboard.tsx` and is passed down as props.

## Styling

- **NativeWind 4** with `tailwind.config.js` `presets: [require("nativewind/preset")]`, `darkMode: 'class'`.
- Brand tokens: `brand` `#3182ce`, `brand-light` `#ebf8ff`, `surface`, `bg` `#f8f7fc`, `text-muted`, `text-faint`, `border`, plus a large `gray-*` scale.
- `global.css` is imported by `app/_layout.tsx` and processed by `withNativeWind(config, { input: "./global.css" })`.
- Dark mode also uses inline colors in `dashboard.tsx` for the shell/header/sidebar; tab components use `dark:` classes.
- `metro.config.js` must keep a **single** React / React Native instance (`extraNodeModules`) and watch the monorepo root, or hooks break.

## Known Limitations

- Google login, forgot password, calendar sync, and push notifications are placeholders.
- No offline queue: failed writes simply alert.
- Weather only loads at mount / when the hourly cache expires; no manual refresh.
- No dedicated garment detail/edit screen; only add + list (+ AI auto-tag).
- The dashboard file is very large and prop-drills state into tabs; new cross-tab state should be added carefully.
- No tests.

---

Last verified against: 2026-12-13 (working tree on `main`; `apps/mobile/{package.json,app.json,metro.config.js,babel.config.js,tailwind.config.js,global.css}`, `app/{_layout,index,login,dashboard}.tsx`, `api/axiosInstance.ts`, `components/**`, `packages/ui-native/src/**`). This file has no backend implementation detail; only the verification date was refreshed during the Rust backend migration.

Update trigger:

- A screen, tab, drawer field, API call, or storage key changes.
- Weather/AI/Auth flow behavior changes.
- NativeWind/Metro/Expo configuration changes.
