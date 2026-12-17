# CloudBox

Private-by-default file storage: uploads stream straight to S3 (Filebase) and open only via short-lived signed URLs.

- `backend/` — Express 5 API (auth, uploads, quotas, assets, sharing, media processing). See [backend/README.md](file:///k:/cloudbox/backend/README.md) and [backend/docs/api.md](file:///k:/cloudbox/backend/docs/api.md).
- `frontend/` — React + Vite + Tailwind app (BrowserRouter, SPA fallback via `public/_redirects`), with an in-browser mock API mode.

## Auth protection

Auth endpoints are guarded by a **self-hosted proof-of-work CAPTCHA** (ALTCHA): the widget fetches a challenge from `GET /api/auth/challenge`, solves it in the browser, and submits the answer with the form. Verification runs in `backend/src/modules/auth/services/altcha/` and is keyed by `ALTCHA_HMAC_SECRET` — no site key or third-party domain is involved.

## More

- [IMPLEMENTATION_STATUS.md](file:///k:/cloudbox/IMPLEMENTATION_STATUS.md) — what is done and what remains
- [PROGRESS.md](file:///k:/cloudbox/PROGRESS.md) — progress and STRIDE review
- [backend/MEDIA.md](file:///k:/cloudbox/backend/MEDIA.md) — media variants and storage
