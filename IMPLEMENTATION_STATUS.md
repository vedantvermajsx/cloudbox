# CloudBox Implementation Status

## Completed

### Foundation & API Gateway
- [x] Express app, CORS, Helmet security headers, JSON body limit (`20kb`), cookie parser, and centralized error handling
- [x] Environment validation in `backend/src/config/env.js` (strict mode by default; relaxed only for explicit `development` or `test`, `TRUST_PROXY` bounds `0`–`5`, auto-loading `backend/.env` when unset)
- [x] Rate limiting (`apiLimit`, `authIpLimit`, `authEmailLimit`, `loginEmailIpLimit`, `otpSendLimit`, `passwordChangeLimit`, `logoutLimit`)
- [x] Audit logging to MongoDB (`auditlogs` collection) and health endpoint (`GET /api/health`)

### Authentication, Email & Bot Protection
- [x] Argon2id password hashing and untrimmed password comparison
- [x] 5-digit OTP verification and password reset codes (HMAC-SHA256 hashed, 5-minute expiry, 1-minute cooldown, 3-attempt lockout)
- [x] Rotating refresh tokens (7-day `httpOnly` cookie with replay detection) and 15-minute access tokens
- [x] Self-hosted proof-of-work CAPTCHA (ALTCHA) end-to-end integration:
  - [x] Widget in `frontend/src/features/Auth.jsx` using the `altcha-widget` web component with `min-h-[78px]` layout-shift reservation and `reset()` on retry; it solves the challenge in the browser, so nothing loads from a third-party domain. It guards sign-up, login and forgot password; verify and resend rely on the 1-minute code cooldown instead
  - [x] Server-side challenge and verification in `backend/src/modules/auth/services/altcha/` (`GET /api/auth/challenge` serves a pre-generated, signed, expiring challenge from a store of up to 100, itself capped at 5/min per IP; `verifyPayload` checks the solution and rejects replays via a single-use ledger), keyed by `ALTCHA_HMAC_SECRET`
- [x] EmailJS integration in `backend/src/modules/notifications/services/email.service.js` and `otpEmail.js` with separate template IDs (`EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID`, `EMAILJS_PASS_RESET_TEMPLATE_ID`, optional `EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID`) and `{{to_email}}`, `{{username}}`, `{{code}}`, `{{message}}` parameters

### Storage, Uploads, Quotas, Assets & Sharing
- [x] Filebase S3 adapter (`generateUploadUrl`, `generateDownloadUrl`, `getObjectMetadata`, `copyObject`, `readHead`, `deleteObject`)
- [x] Two-step upload flow (`POST /api/uploads/init`, `POST /api/uploads/:id/complete`) with magic-byte verification, reservation tracking, and startup/periodic sweep cleanup for abandoned/reused upload keys
- [x] Per-user quotas (`500 MB` total storage, `100 MB` daily upload cap) and global storage cap (`GLOBAL_STORAGE_BYTES`, defaulting to `4.5 GB`)
- [x] Asset CRUD (`GET /api/assets`, `GET /api/assets/:id`, `GET /api/assets/:id/download`, `PATCH /api/assets/:id`, `DELETE /api/assets/:id`)
- [x] Share links (`POST /api/assets/:id/links`, `GET /api/links`, `DELETE /api/links/:id`, `GET /api/shared/:key`) with hashed tokens and random `publicId`s
- [x] Usage summary (`GET /api/usage`) and user profile/password management (`PATCH /api/users/me`, `POST /api/users/me/password`)

### Frontend & Documentation
- [x] React + Vite + Tailwind UI (`Landing`, `Auth` flows, `Home`, `Files`, `Upload`, `Sharing`, `Storage`, `Settings`, and in-browser mock API mode)
- [x] API documentation written in `backend/docs/api.md`
- [x] Unit tests for file types, queue, and quota global/per-user caps

---

## Remaining / Required

### Infrastructure & Live Verification
- [ ] Confirm Filebase bucket is private **object storage** (not an IPFS bucket, which would expose CIDs publicly)
- [ ] Fill `FILEBASE_BUCKET` in `backend/.env` and set `VITE_MOCK=false` in `frontend/.env` for full live testing
- [ ] Run end-to-end tests against real Filebase, live browser CAPTCHA solves, EmailJS, and MongoDB (`TEST_MONGODB_URI=... npm test`)

### Media Processing & Queue Extensions
- [ ] Implement asset processing jobs and workers (`backend/src/modules/processing/` and `processAsset.job.js`) for Sharp image thumbnails/optimization, FFmpeg video/audio processing, and audio metadata
- [ ] Add job status tracking and processing timeouts (and startup reconciliation if needed)

### Security Hardening & Deployment
- [ ] Add strict SVG validation/sanitization or disable SVG uploads, and add malware scanning before public sharing (`T2`)
- [ ] Upgrade Mongoose / MongoDB driver to resolve published driver advisories (`T3`)
- [ ] Add `EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID` template in EmailJS so password-changed alerts don't fall back to the reset template
- [ ] Configure production environment (`NODE_ENV=production`, `TRUST_PROXY`, production `CLIENT_URL`, production `ALTCHA_HMAC_SECRET`, CSP headers on the frontend host, and Cloudflare/edge protection for `/api/auth/logout`)
- [ ] Deploy backend and frontend, and verify `req.ip` behind the production proxy
