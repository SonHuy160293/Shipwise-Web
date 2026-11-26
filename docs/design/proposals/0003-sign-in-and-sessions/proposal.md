# 0003 Sign-in and sessions — Design proposal

Spec: `../Shipwise/docs/specs/0003-sign-in-and-sessions.md` (draft) · Design tokens: `DESIGN.md` · Base pattern: `docs/design/proposals/0001-user-registration/proposal.md`

## Flow

```mermaid
flowchart TD
  Start["Visitor opens app"] --> Target{"Requested route"}

  Target -- "Workspace route (/organizations, etc.)" --> CheckWs["Session check (full-page LoadingIndicator)"]
  CheckWs --> WsResult{"GET /api/v1/account (with 1x refresh on 401)"}
  WsResult -- "200 Signed in" --> Workspace["Workspace (AppLayout + User menu)"]
  WsResult -- "401 Signed out" --> RedirectSignIn["Redirect to /sign-in?returnTo=<path>"]
  WsResult -- "Network / 5xx" --> SessionErr["Full-page ErrorState with Try again"]
  SessionErr -- "Try again" --> CheckWs

  Target -- "/sign-in or /register" --> CheckPub["Session check (full-page LoadingIndicator)"]
  CheckPub --> PubResult{"Already signed in?"}
  PubResult -- "Yes" --> RedirectOrg["Redirect to /organizations"]
  PubResult -- "No" --> AuthRoute{"Route"}

  AuthRoute -- "/register" --> RegisterFlow["Register form → 201 Confirmation with Sign in link"]
  RegisterFlow -- "Click Sign in" --> SignInIdle["Sign-in form (/sign-in)"]

  AuthRoute -- "/sign-in" --> SignInIdle
  RedirectSignIn --> SignInIdle

  SignInIdle -- "Click Create an account" --> RegisterFlow
  SignInIdle --> Submit["Submit sign-in"]
  Submit --> ClientValid{"Client validation passes?"}
  ClientValid -- "No" --> FieldErr["Show field errors; focus first invalid field"]
  FieldErr --> SignInIdle
  ClientValid -- "Yes" --> Submitting["Submitting (button disabled, inputs read-only)"]
  Submitting --> ApiResult{"POST /api/v1/auth/sign-in"}
  ApiResult -- "200 OK" --> Dest{"Valid internal returnTo?"}
  Dest -- "Yes" --> LandReturn["Navigate to returnTo"]
  Dest -- "No" --> LandOrg["Navigate to /organizations"]
  ApiResult -- "400 Validation.Failure" --> ServerFieldErr["Map field errors; focus first invalid field"]
  ApiResult -- "401 Auth.InvalidCredentials" --> InvalidCreds["Form alert; keep email, clear password; focus alert"]
  ApiResult -- "429 Request.TooManyRequests" --> Throttled["Form alert with Retry-After; focus alert"]
  ApiResult -- "Network / 5xx / 403 / 413" --> SignInFail["Form alert; re-enable submit; focus alert"]
  ServerFieldErr --> SignInIdle
  InvalidCreds --> SignInIdle
  Throttled --> SignInIdle
  SignInFail --> SignInIdle

  Workspace --> OpenMenu["Open user menu"]
  OpenMenu -- "Click Sign out" --> SigningOut["POST /api/v1/auth/sign-out"]
  SigningOut -- "200 or error" --> ClearAndLeave["Clear cached server data; redirect to /sign-in"]
```

- **Entry:**
  - Direct visit to `/sign-in` (or via `"Sign in"` on the registration confirmation).
  - Redirect from any protected workspace route when signed out (`/sign-in?returnTo=<encoded internal path>`).
- **Exit:**
  - Successful sign-in lands on `returnTo` (accepted only if it starts with a single `/` and is not `//` or a URL) or `/organizations`.
  - Sign-out from the user menu clears all cached server data and lands on `/sign-in` (even if the sign-out request fails).
  - Visiting `/sign-in` or `/register` while already signed in redirects to `/organizations`.

## Screens

### 1. Sign-in page (`/sign-in`)

- **Route & shell:** Public route in `PublicLayout` (`src/app/layouts/public-layout.tsx`), matching `/register`.
- **Reused components (`src/components`):**
  - `PageContainer` (`src/components/layout/page.tsx`)
  - `Form`, `FormField`, `FormItem`, `FormLabel`, `FormControl`, `FormMessage` (`src/components/ui/form.tsx`)
  - `Input` (`src/components/ui/input.tsx`, `h-11` = `44px` on this form, matching `RegisterForm`)
  - `Button` (`src/components/ui/button.tsx`, `w-full` primary submit at `44px` height; `variant="ghost" size="icon"` `44px × 44px` password visibility toggle)
  - `LoadingIndicator` (`src/components/shared/loading-indicator.tsx`) for lazy chunk fallback
- **Layout:** Follows `RegisterForm` (`mx-auto w-full max-w-md rounded-lg border bg-card p-6 md:p-8` on `#FFFFFF` canvas, full width at `375px`, centered `448px` card at `768px` and `1440px`).
  - Heading (`h1`, `text-3xl font-semibold tracking-tight`): `"Sign in"`
  - Fields in order: `Email` (`type="email"`, `autoComplete="username"`), `Password` (`type="password"`, `autoComplete="current-password"`, with Show/Hide toggle). No helper text required on either field.
  - Form-level `role="alert"` container above the submit button.
  - Primary submit button: `"Sign in"`.
  - Footer link below the form: `"Create an account"` → `/register`.

### 2. Session-check loading state & redirect (route guards)

- **Routes:** Wraps workspace routes under `AppLayout` (protected) and auth routes `/sign-in`, `/register` (public-only redirect when already signed in).
- **Reused components (`src/components`):**
  - `LoadingIndicator` (`src/components/shared/loading-indicator.tsx`) centered in a full-viewport (`min-h-dvh`) `#FFFFFF` container so no workspace sidebar, header, or page content renders before the session check finishes (AC-20).
  - `ErrorState` (`src/components/shared/error-state.tsx`) if the session check fails due to a non-401 network or server error, offering `"Try again"`.

### 3. User menu with sign-out (`AppLayout`)

- **Route & shell:** Header user menu in `AppLayout` (`src/app/layouts/app-layout.tsx`) across all protected workspace routes (`375px`, `768px`, `1440px`).
- **Reused components (`src/components`):**
  - `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`, `DropdownMenuLabel`, `DropdownMenuItem`, `DropdownMenuSeparator` (`src/components/ui/dropdown-menu.tsx`)
  - `Button` (`src/components/ui/button.tsx`)
- **Presentation:**
  - Trigger (`aria-label="Open user menu"`): circular `size-8` bordered initials badge derived from `displayName` (up to 2 uppercase characters), followed by `displayName` at `sm` and wider (`hidden max-w-40 truncate text-sm sm:inline` so long display names up to 100 chars never overflow the header), and `ChevronDown`.
  - Menu label (`DropdownMenuLabel`): `displayName` (`font-medium text-foreground truncate`) over `email` (`text-xs font-normal text-muted-foreground truncate`).
  - Items: `"My Profile"` (`Link to="/profile"`), separator, `"Sign out"` (replaces `"Logout (not connected)"` and removes the `"Authentication is not configured."` note).

### 4. Registration confirmation (`/register` success state)

- **Route & shell:** Existing `RegisterForm` confirmation card in `PublicLayout`.
- **Change:** Keep `"Account created"` heading and `"Your account for {email} is ready. You have not been signed in."` status text. Add a `"Sign in"` link (`Button asChild` with `Link to="/sign-in"`, `44px` height, `mt-6`) with no query string so no personal data enters the URL (AC-22).

## States

### Sign-in page (`/sign-in`)

| State                                                            | What the user sees                                                                                                                                                                           | What the user can do                                                               |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| **Loading (route chunk)**                                        | `LoadingIndicator` (`role="status"`, `"Loading page…"`).                                                                                                                                     | Wait for the route chunk to load.                                                  |
| **Idle**                                                         | `"Sign in"` card with `Email` and `Password` inputs, `"Show password"` toggle, enabled `"Sign in"` button, and `"Create an account"` link to `/register`.                                    | Enter credentials, toggle password visibility, navigate to `/register`, or submit. |
| **Empty**                                                        | Not applicable (no remote list data; initial state is idle).                                                                                                                                 | —                                                                                  |
| **Client validation error**                                      | Inline `FormMessage` under each invalid field (`email` or `password` empty or over max length); `aria-invalid="true"` on invalid inputs; focus moves to the first invalid field.             | Edit invalid fields and resubmit.                                                  |
| **Submitting / disabled**                                        | Submit button disabled and reads `"Signing in…"`; inputs are `readOnly`; persistent `role="status"` live region announces `"Signing in…"`; duplicate submission blocked.                     | Wait for the response.                                                             |
| **Server field errors (`400 Validation.Failure`)**               | Mapped frontend validation message under each field named in `error.errors` (`email`, `password`), never raw server text; focus moves to the first invalid field.                            | Correct the highlighted fields and resubmit.                                       |
| **Invalid credentials (`401 Auth.InvalidCredentials`)**          | Form-level `role="alert"`: `"Email or password is incorrect."` (never indicates which field failed). Email is kept; **password is cleared**; focus moves to the alert.                       | Re-enter password (or edit email) and resubmit.                                    |
| **Throttled (`429 Request.TooManyRequests`)**                    | Form-level `role="alert"`: `"Too many sign-in attempts. Please wait N seconds and try again."` (`N` from `Retry-After`, or `"a moment"` if absent). Email is kept; focus moves to the alert. | Wait, then resubmit.                                                               |
| **Request failure with retry (network / `5xx` / `403` / `413`)** | Form-level `role="alert"`: `"Unable to sign in right now. Please try again."` Submit button is re-enabled; email is kept; focus moves to the alert.                                          | Retry submitting without retyping email.                                           |
| **Success (`200 OK`)**                                           | Password cleared from memory; user is navigated to validated internal `returnTo` or `/organizations`.                                                                                        | Use the workspace.                                                                 |
| **Already signed in**                                            | Redirected to `/organizations` (no sign-in form shown).                                                                                                                                      | Use the workspace.                                                                 |
| **Permission denied**                                            | Not applicable (public endpoint).                                                                                                                                                            | —                                                                                  |

### Session check (protected routes & public auth guard)

| State                                            | What the user sees                                                                                                           | What the user can do                                 |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Loading (checking session)**                   | Full-page centered `LoadingIndicator` (`role="status"`). No workspace sidebar, header, or content is rendered.               | Wait for session check to finish.                    |
| **Success (signed in)**                          | On workspace routes: full `AppLayout` and target page. On `/sign-in` or `/register`: immediate redirect to `/organizations`. | Use the workspace.                                   |
| **Signed out (`401` after refresh attempt)**     | On workspace routes: redirect to `/sign-in?returnTo=<encoded path>`. On `/sign-in` or `/register`: render the auth page.     | Sign in or create an account.                        |
| **Request failure with retry (network / `5xx`)** | Full-page `ErrorState` (`role="alert"`) with `"Try again"` button.                                                           | Click `"Try again"` to re-run `GET /api/v1/account`. |
| **Empty / Submitting / Permission denied**       | Not applicable.                                                                                                              | —                                                    |

### User menu & sign-out (`AppLayout`)

| State                                                      | What the user sees                                                                                                                             | What the user can do                                |
| ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Idle (signed in)**                                       | Trigger shows initials badge + `displayName` (`sm+`). Menu shows `displayName`, `email`, `"My Profile"`, and enabled `"Sign out"`.             | Open menu, visit `/profile`, or click `"Sign out"`. |
| **Submitting (`POST /api/v1/auth/sign-out`)**              | `"Sign out"` item is disabled and reads `"Signing out…"`; `role="status"` announces `"Signing out…"`.                                          | Wait for sign-out to finish.                        |
| **Success or request failure**                             | All cached server data is cleared (`queryClient.clear()`) and user is navigated to `/sign-in` (even if the sign-out request fails, per AC-21). | Sign in again.                                      |
| **Loading / Empty / Validation error / Permission denied** | Not applicable (`AppLayout` only renders after the account query succeeds).                                                                    | —                                                   |

### Registration confirmation (`/register`)

| State                       | What the user sees                                                                                                                                                                    | What the user can do                   |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| **Success (`201 Created`)** | `"Account created"` heading (focused), `"Your account for {email} is ready. You have not been signed in."` (`role="status"`), and a `"Sign in"` link to `/sign-in` (no email in URL). | Click `"Sign in"` to go to `/sign-in`. |

## Data needed

### Sent

| Action                    | Endpoint                     | Fields / Body                                                                                                | Notes                                                                                              |
| ------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Sign in                   | `POST /api/v1/auth/sign-in`  | `email` (required, trimmed, 1–254 chars, no format check), `password` (required, 1–128 chars, never trimmed) | Same-origin credentials (`credentials: 'same-origin'`); cookies set by API.                        |
| Check session / load user | `GET /api/v1/account`        | None                                                                                                         | Access cookie sent automatically; shared `401` refresh-and-retry handled by fetch client (AC-18).  |
| Refresh session           | `POST /api/v1/auth/refresh`  | None                                                                                                         | Triggered transparently by fetch client on `401`; refresh cookie sent automatically.               |
| Sign out                  | `POST /api/v1/auth/sign-out` | None                                                                                                         | Clears cookies; frontend clears query cache and navigates to `/sign-in` on both success and error. |

### Shown

- **User menu trigger & label:** `displayName` (plus client-derived initials) and `email` from `GET /api/v1/account` (and seeded into cache from `POST /api/v1/auth/sign-in` `200` `data: { userId, email, displayName }`).
- **Sign-in errors:** Mapped from `400 Validation.Failure` (`error.errors` keyed by `email`, `password`), `401 Auth.InvalidCredentials`, `429 Request.TooManyRequests` (`Retry-After`), and `403`/`413`/`5xx`/network failures — never raw server text.
- **Contract gaps:** None. All required fields and error codes are present in spec 0003's API contract.

## Accessibility

- **Sign-in keyboard order:**
  1. `"Skip to content"` link → `#main-content`
  2. Shipwise header wordmark
  3. `Email` input
  4. `Password` input
  5. `"Show password"` / `"Hide password"` button (`type="button"`, `aria-pressed`, `44px × 44px`)
  6. `"Sign in"` submit button (`44px` height)
  7. `"Create an account"` link → `/register`
- **Focus management (AC-23):**
  - Client validation or `400` server field errors: focus moves to the first invalid field (`email` then `password`).
  - Form-level errors (`401`, `429`, network/`5xx`/`403`/`413`): focus moves to the `role="alert"` container (`tabIndex={-1}`), which announces the error and keeps keyboard users oriented.
  - Registration confirmation: focus remains on the `"Account created"` heading (`tabIndex={-1}`), with `"Sign in"` as the next Tab stop.
  - User menu: Radix `DropdownMenu` handles `Enter`/`Space` open, arrow-key navigation, `Escape` dismissal, and focus restoration to the trigger.
- **Labels & live announcements:**
  - Persistent visible `<label>` on `Email` and `Password`, linked to `FormMessage` via `aria-describedby` and `aria-invalid`.
  - Form-level alerts use `role="alert"`.
  - Persistent `role="status"` region announces `"Signing in…"` while submitting (and `"Signing out…"` in the user menu).
  - Status is never communicated by color alone.

## Open questions and simplifications

- **No open blockers.** Spec 0003's decisions and UI requirements are complete and aligned with the API contract.
- **Simplification — `PublicLayout` wordmark destination:** Today `PublicLayout` links the Shipwise wordmark to `/register`. With `/sign-in` introduced, updating that link to `/sign-in` (the primary entry for returning users) keeps public navigation predictable; confirm during spec reconciliation.
- **Simplification — Initials derivation:** Derive initials purely on the client from `displayName` (first letter of the first two whitespace-separated words, or first two characters of a single word, uppercased) so no extra API field is needed.
- **Simplification — Long `displayName` / `email` handling:** Apply `truncate` (`max-w-40` in the navbar trigger, full width inside the `w-60` dropdown) so 100-character display names and 254-character emails stay single-line without breaking `375px` or `768px` headers.
