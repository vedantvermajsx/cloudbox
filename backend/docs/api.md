# CloudBox API

Base URL: `/api`

Authenticated endpoints require `Authorization: Bearer <accessToken>` (15-minute lifetime). Refresh tokens are stored in an `httpOnly` cookie (`refresh`, path `/api/auth`, 7-day lifetime, rotated on every refresh).

Errors return `{ "message": "..." }`. Global rate limit: 600 requests per 15 minutes per IP.

## Health

- `GET /api/health` → `200 { "ok": true }`

## Authentication (`/api/auth`)

Refresh and logout enforce `Origin` matching `CLIENT_URL` when an `Origin` header is present.

- `POST /api/auth/register` — Rate limits: 20/hr IP, 20/hr email, 5/hr OTP. Turnstile action: `register`.
  - Body: `{ "name", "email", "password", "captcha" }`
  - `202 {}` (sends 5-digit OTP valid for 5 min; pending signup expires in 15 min)
- `POST /api/auth/verify-otp` — Rate limits: 20/hr IP, 20/hr email.
  - Body: `{ "email", "otp" }`
  - `201 {}`
- `POST /api/auth/resend-otp` — Rate limits: 20/hr IP, 20/hr email, 5/hr OTP (1-min cooldown). Turnstile action: `resend`.
  - Body: `{ "email", "captcha" }`
  - `200 {}`
- `POST /api/auth/login` — Rate limits: 20/hr IP, 20/hr IP+email. Turnstile action: `login`.
  - Body: `{ "email", "password", "captcha", "remember" }`
  - `200 { "accessToken", "user": { "name", "email" } }` + `Set-Cookie: refresh`
- `POST /api/auth/refresh`
  - `200 { "accessToken", "user": { "name", "email" } }` + rotated `Set-Cookie: refresh`
- `POST /api/auth/logout` — Rate limit: 30 / 15 min per IP.
  - `200 {}` (clears `refresh` cookie and revokes session)
- `POST /api/auth/forgot-password` — Rate limits: 20/hr IP, 20/hr email, 5/hr OTP. Turnstile action: `forgot`.
  - Body: `{ "email", "captcha" }`
  - `200 {}` (identical response whether or not the account exists)
- `POST /api/auth/reset-password` — Rate limits: 20/hr IP, 20/hr email.
  - Body: `{ "email", "otp", "password" }`
  - `200 {}` (revokes all sessions and clears `refresh` cookie)

## Users (`/api/users`, auth required)

- `PATCH /api/users/me`
  - Body: `{ "name" }`
  - `200 { "name", "email" }`
- `POST /api/users/me/password` — Rate limit: 20/hr per user.
  - Body: `{ "currentPassword", "newPassword" }`
  - `200 {}` (signs out all sessions)

## Uploads (`/api/uploads`, auth required)

Per-user limits: 500 MB total storage, 100 MB daily uploads. Global bucket cap: `GLOBAL_STORAGE_BYTES` (default 4.5 GB).

- `POST /api/uploads/init`
  - Body: `{ "name", "size" }`
  - `200 { "uploadId", "url" }` (presigned PUT URL valid for 15 min)
- `POST /api/uploads/:id/complete`
  - Verifies uploaded size and magic bytes, promotes object to user asset, settles quota.
  - `201 {}`

## Assets (`/api/assets`, auth required)

- `GET /api/assets?search=&category=&sort=date|name|size&page=1`
  - `200 { "items": [...], "pages": number }` (up to 100 items per page)
- `GET /api/assets/:id`
  - `200` asset metadata and signed view URL
- `GET /api/assets/:id/download`
  - `200 { "url" }` (signed attachment download URL)
- `PATCH /api/assets/:id`
  - Body: `{ "originalName"?, "visibility"?: "public" | "private" }`
  - `200` updated asset
- `DELETE /api/assets/:id`
  - `200 {}`
- `POST /api/assets/:id/links`
  - Body: `{ "expiresIn": 3600 | 86400 | 604800 }`
  - `201 { "_id", "url", "expiresAt" }` (share URL is returned only on creation)

## Sharing (`/api/links` auth required, `/api/shared` public)

- `GET /api/links`
  - `200 { "items": [{ "_id", "assetId", "assetName", "expiresAt" }] }`
- `DELETE /api/links/:id`
  - `200 {}`
- `GET /api/shared/:key` (public; accepts share token or asset `publicId`)
  - `200` asset metadata and signed view URL

## Usage (`/api/usage`, auth required)

- `GET /api/usage`
  - `200 { "by", "storedBytes", "count", "totalBytes", "dailyBytes", "pendingBytes", "dailyLimit", "links" }`
