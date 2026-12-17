# CloudBox API
1. `cp .env.example .env` and fill in MongoDB, JWT secrets (two different long random strings) and Filebase keys.
2. `npm install && npm run dev`
3. In `frontend/.env` set `VITE_MOCK=false`, `VITE_API_URL=http://localhost:3000/api`.

Without the EmailJS keys, verification codes print in this terminal (development only).
The Filebase bucket needs CORS allowing PUT and GET from your frontend origin.
In production set NODE_ENV=production and TRUST_PROXY=1, and set the variables in the host's dashboard.
Not built yet: media processing, cache.

## Email queue
`queueMail()` is the producer; `modules/queue/workers/worker.js` starts the
consumer. Sending happens outside the request, one message at a time (EmailJS
allows one request per second), with exponential-backoff retries. If every
attempt for a verification/reset code fails, that code is retired and the
resend cooldown is lifted. The queue is in memory, so a restart drops pending
mail (the code can be requested again).

## Email (EmailJS)
1. Add an email service and templates: To Email `{{to_email}}`, Subject `{{subject}}`, body `{{username}}` / `{{code}}` / `{{message}}`.
2. In Account > Security, allow API requests from non-browser applications.
3. Set the EMAILJS_* variables in backend/.env only. Never put the private key in the frontend.
4. Optionally use separate templates with `EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID`,
   `EMAILJS_PASS_RESET_TEMPLATE_ID` and `EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID`
   (the last one falls back to the pass-reset template).

## Auth secrets
`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` must be different, long random
strings. `OTP_SECRET` is optional: when set, it is used to key the stored OTP
hashes; otherwise a separate key is derived from `JWT_REFRESH_SECRET`.

## Limits
- Sign-up, login and reset endpoints: 20 requests per hour per IP, and per email.
- Codes sent: 5 per hour per email, at least 1 minute apart. Three wrong guesses delete a code.
- Counters live in memory and reset when the server restarts.

## Production login
If frontend and API are on different domains, some browsers block the refresh cookie.
Rewrite `/api/*` on the frontend host to the backend and set `VITE_API_URL=/api`.

## Tests
`TEST_MONGODB_URI=mongodb://127.0.0.1:27017/cloudbox_test npm test` (drops that database)

## Logs, sign-up and CAPTCHA
- Requests that change data, fail, download or open shared files are saved in `auditlogs` (capped at 50 MB).
- Unverified sign-ups stay in memory for 15 minutes; run a single server instance.
- Self-hosted proof-of-work CAPTCHA (ALTCHA) covers sign-up, login and forgot password (verify and resend rely on the 1-minute cooldown and rate limits instead). Set `ALTCHA_HMAC_SECRET` here; the frontend widget fetches its challenge from `GET /api/auth/challenge`, so no site key or third-party domain is involved. That endpoint serves pre-generated challenges and is capped at 5 requests per minute per IP.
- Storage limit: 500 MB per user.
