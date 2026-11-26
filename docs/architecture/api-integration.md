# API integration

`VITE_API_BASE_URL` is a public API prefix, defaulting to `/api`. An absolute
deployment URL must include that prefix, for example `https://host/api`. Feature
requests use paths relative to the prefix, such as `/v1/auth/register`. Restart
Vite after editing env files; production values are embedded at build time.

In development, Vite forwards `/api` unchanged to the Gateway on
`http://127.0.0.1:19090`; the Gateway forwards account and auth requests to the Identity API
on port 19091. Start both backend hosts using the backend README instructions.
The browser calls its own Vite origin, so this route needs no browser CORS
override. The dev proxy is not included in the production build; deployment
must expose the Gateway on the frontend origin for session cookies.

## Generate real contracts

```powershell
$env:OPENAPI_SPEC = '..\Shipwise\contracts\openapi\shipwise.v1.json'
npm run api:generate
```

The backend repository (sibling folder Shipwise) owns
`contracts/openapi/shipwise.v1.json`, first published by spec 0001 task 1.
HTTP(S) spec URLs also work. Set `OPENAPI_SPEC` in the shell: the generator does
not load `.env` files. It fails without a spec or on generation errors. Commit
generated `schema.d.ts` separately from handwritten hooks and do not edit or
format it manually. Pin backend spec versions in CI once contract publishing
exists. `openapi-typescript` generates compile-time types only, not runtime
validators.

The native-fetch HTTP client supports get/post/put/patch/delete with body,
headers and `AbortSignal`. Non-2xx responses become `ApiResponseError`, a
subclass of the existing `ApiError` under `src/lib/api` that preserves current
retry and safe-message behavior. A runtime-validated failure envelope exposes
`code` and field `errors`; a nonnegative safe-integer `Retry-After` delta is
available as `retryAfterSeconds`. Missing, malformed and non-JSON error bodies
fall back to the status alone. Server message/trace text is discarded; field
message strings are metadata and must never be rendered directly.

The client handles 204/205/blank responses, checks JSON content type and rejects
malformed JSON. Successful typed JSON relies on the caller's contract; use a
Zod schema when runtime validation is required. Return types include
`undefined` for empty responses. Network/abort errors retain their identity;
`errorMessage` provides safe user copy. Never show raw exception messages.

Use feature-local query/mutation hooks, generated `paths` types, real documented
paths and tenant-scoped query keys. Pass query cancellation through. Check
actual non-empty payloads where required. Do not automatically retry writes.

## Registration handoff (spec 0001 task 2)

The public `@/features/auth` entry exports:

- `registrationSchema`, `registrationFieldMessages`, `RegistrationInput` and
  field/error types. Validation matches the spec and backend, including Unicode
  whitespace trimming for email/name, exactly one `@` and a dot after it, no
  whitespace in email, no control characters in names, and an untrimmed
  12–128-character password. Case is preserved; the backend normalizes identity.
- `registerUser(input, { signal })`, which posts the three validated fields and
  runtime-validates the success envelope and UUID before returning `{ userId }`.
  It preserves cancellation and wraps other failures in `RegistrationError`.
- `useRegisterMutation()`, a feature-local TanStack mutation with retries off
  and `gcTime: 0`. `mutateAsync(input)` returns the user id; it creates no session
  and invalidates no unrelated queries.
- `mapRegistrationError(error)`, returning a discriminated `RegistrationFailure`:
  `validation` (400, known field names mapped to local messages), `email-taken`
  (409, email error), `rate-limited` (429, optional seconds and wait message),
  `unavailable` (404), or `failure` (network, 413, 5xx, unknown/malformed results).
  Status and agreed code must match. No raw server text is shown.

Task 3 consumes the hook and schema, renders the approved states, and sets field
errors from `details.fieldErrors` or the safe mapper. Block duplicate submits
while pending. On success, keep the submitted email for the confirmation,
clear the form's password, and call mutation `reset()` to release mutation
variables (which otherwise include the password while observed). Inactive
mutations are removed immediately; do not persist or log mutation state.

## Sessions (spec 0003 task 2)

The browser sends `credentials: 'same-origin'`. Identity owns both HttpOnly
cookies, rotates the refresh cookie, and checks the origin on auth writes.
The frontend never reads, stores or supplies a token. The backend authorizes
every protected request.

For protected endpoints use `protectedRequest(client, method, path, options)`
from `@/features/auth`. Pass the active TanStack Query client and the query's
abort signal. After a 401, requests from the same tab share one refresh and
retry at most once. Aborting one caller suppresses its replay. A refresh 401,
or a repeated 401, marks the session signed out. Other refresh failures mark
the account check failed and let the user retry. Use plain `http` for public
operations, including registration, sign-in, refresh and sign-out.

The auth entry exports the following for the screens:

- `useAccountQuery()` returns query data with a `status` of `signed-in`
  (with `account`), `signed-out` or `check-failed`. The initial query has
  no data while checking. Its `refetch()` repeats the check.
- `signInSchema`, `SignInInput` and `signInFieldMessages` describe the two
  fields. Email is trimmed without a format check. Password is sent verbatim.
- `useSignInMutation(onSignedIn)` posts the validated fields and seeds the
  account query with the validated response. In the success callback navigate
  with replace to `signInDestination(searchParams.get('returnTo'))`.
  `mapSignInError(error)` returns local copy and a typed `validation`,
  `invalid-credentials`, `rate-limited` or `failure` result. Validation has
  field errors and rate limiting has optional retry seconds. Clear the form
  password on success or invalid credentials and reset the mutation when its
  result has been consumed to release submitted variables.
- `useSignOutMutation(onSignedOut)` takes no mutation input. After success
  or failure it clears cached server data, publishes the signed-out state
  and calls the callback. Navigate with replace to `/sign-in` there.

`SessionRoute` checks the account before mounting either layout. It preserves
pathname, search and hash in the workspace's sign-in redirect. Signed-in
visitors to either public auth page go to `/organizations`. Task 3 replaces
the default sign-in page stub and styles its named `SessionCheckState`
component, which receives either `checking` or `check-failed` with `onRetry`.
