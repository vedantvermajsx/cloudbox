# CloudBox: Progress and STRIDE Review

**Date:** 14 December 2026. **Reviewed:** `backend_1.zip` against SRS v1.1, then updated with the fixes in section 2.

## 1. Progress

| Phase | Status | Notes |
|---|---|---|
| 1. Foundation | Done | Many placeholder files are still empty |
| 2. API gateway | Mostly done | Routing, JWT, headers, rate limits, health check. Audit logging to MongoDB |
| 3. Authentication | Done, tested | OTP, self-hosted PoW CAPTCHA, rotating sessions, password reset, EmailJS |
| 4. Storage (Filebase) | Written, untested | Never run against a real bucket |
| 5. Uploads and quotas | Written, untested | See T1 and D3 |
| 6. Asset management | Written, untested | |
| 7. Sharing | Written, untested | |
| 8. Background processing | Started | Email queue only (no job statuses or timeouts). No cache, Sharp, FFmpeg or audio metadata |
| 9. Testing and deployment | Started | Backend tests added, `docs/api.md` empty, not deployed |

**Checks on this review:**
- Backend tests: 5 of 5 pass on a real MongoDB, with email, CAPTCHA and storage simulated.
- Frontend production build: succeeds.
- Not tested: real EmailJS, CAPTCHA, Filebase, or the screens in a browser.

## 2. Status after fixes

| ID | Status |
|---|---|
| S1 | Accepted by project owner |
| S3 | Fixed: `TRUST_PROXY` is validated and required in production. Still verify the logged IP after deploying |
| T1 | Fixed: the URL itself cannot be revoked, so a reused upload is deleted after the URL expires |
| R1 | Fixed: `auditlogs` collection, capped at 50 MB |
| I2 | Fixed: `.gitignore` added |
| I5 | Fixed: random public IDs |
| D1 | Reduced: 500 MB per user. No global cap, so 10 full accounts fill a 5 GB plan |
| D3 | Fixed: CAPTCHA on forgot password; resend is capped by the 1-minute code cooldown |
| D5 | Partly fixed: interrupted uploads release their quota |
| I1, I3, I4, I6, S2, T2, T3, D2, D4 | Open |

Also: unverified sign-ups are held in memory for 15 minutes and are lost on restart. The verification code hash and email are in MongoDB for at most that long. Logout is limited to 30 requests per 15 minutes per IP; a flood from many IPs needs protection in front of the server, such as Cloudflare.

## 3. STRIDE findings (as first reviewed)

"Reproduced" means an attack was run locally. "Review" means it was found by reading code or provider documentation.

### Spoofing

| ID | Severity | Finding | Fix | Evidence |
|---|---|---|---|---|
| S1 | High | **Account pre-hijacking.** Someone registers again with a pending user's email and their own password. If the user enters the newest code, the account gets the attacker's password | Give the registering browser a pending sign-up token and require it at verification | Reproduced |
| S2 | High if misconfigured | Without `NODE_ENV=production`, CAPTCHA and email keys are optional, secrets may be weak, cookies are not `Secure`, and missing email keys print codes to logs | Default to strict mode; allow relaxed mode only for explicit `development` or `test` | Review |
| S3 | Medium | A `TRUST_PROXY` value that is too high lets clients fake their IP and avoid IP limits. Too low makes all users share one limit | Verify `req.ip` on the deployed host | Review |

### Tampering

| ID | Severity | Finding | Fix | Evidence |
|---|---|---|---|---|
| T1 | High | **Upload URL can be reused.** It stays valid for 15 minutes after completion, so a second PUT recreates the temporary object. Nothing tracks or deletes it, so it bypasses quota | Keep a cleanup record until after URL expiry, then delete the temporary key again | Review |
| T2 | Medium | Only the first bytes are checked. Any text starting with `<` passes as SVG, and APK/ZIP files are not scanned for malware | Validate SVG properly or drop it; scan before public sharing | Review |
| T3 | Medium | MongoDB driver 6.20.0 has published advisories (`npm audit`: critical) | Update Mongoose; a full fix needs a major upgrade, so retest | `npm audit` |

### Repudiation

| ID | Severity | Finding | Fix | Evidence |
|---|---|---|---|---|
| R1 | Medium | No audit trail for logins, failures, password changes, deletions or sharing. Abuse cannot be traced | Add structured logs with user ID, IP, action and time. Never log codes or tokens | Review |

### Information disclosure

| ID | Severity | Finding | Fix | Evidence |
|---|---|---|---|---|
| I1 | **Critical if the bucket is IPFS** | Anything with an IPFS CID is public, and Filebase returns the CID in a response header. A share recipient could keep access after expiry or revocation | Use a Filebase **object storage** bucket that is private, not an IPFS bucket. Update SRS 5.1 | Review (Filebase docs) |
| I2 | Medium | No `.gitignore` in the upload, so `.env` secrets could be committed | Add one that excludes `.env` | Review |
| I3 | Low | Sign-up says when an email is already registered. Resend can also reveal a pending sign-up | Return the same response and email the owner instead | Review |
| I4 | Low | Signed file URLs contain the user ID and work for 5 minutes after revocation (previously accepted) | No change needed for now | Review |
| I5 | Low | Public links use MongoDB IDs, which are partly predictable | Use a random public ID | Review |
| I6 | Low | Share tokens are in URL paths and may appear in host logs. The frontend host has no Content Security Policy configured in the project | Redact logs; add a CSP | Review |

### Denial of service

| ID | Severity | Finding | Fix | Evidence |
|---|---|---|---|---|
| D1 | High | Each user may store 5 GB, but the whole Filebase free plan is 5 GB. Sign-ups are not capped | Set a small per-user cap and a global cap | Review |
| D2 | Medium | **Victim lockout.** 20 requests with someone's email block their login for up to an hour | Limit login by email and IP together, or ask for CAPTCHA instead of blocking | Reproduced |
| D3 | Medium | Forgot and resend have no CAPTCHA, so bots can use up the EmailJS quota | Add a self-hosted PoW CAPTCHA to forgot password; resend is capped by the 1-minute cooldown | Review |
| D4 | Low | Rate limits and queued emails are lost on restart | Acceptable for now | Review |
| D5 | Low | A crash during upload completion can leave quota reserved for the day. Parallel uploads can slightly exceed total storage | Reconcile on startup | Review |

### Elevation of privilege

No issue found by review. File and link operations check the owner, access tokens are tied to a live session, and the JWT algorithm is fixed.

## 4. Already in place

Argon2id hashing, hashed single-use codes with three tries, rotating refresh tokens with replay detection, immediate logout, hashed share tokens, server-generated object keys, and server-side credentials.

## 5. Other known bug

If `EMAILJS_PASSWORD_CHANGED_TEMPLATE_ID` is empty, the password-changed notice uses the reset template and can show an empty code box.

## 6. Next steps

- [ ] I1: confirm the Filebase bucket is object storage, not IPFS
- [ ] Set a global storage cap
- [ ] Test with real Filebase, CAPTCHA and EmailJS
- [ ] D2, S2, T2, T3: remaining hardening
- [ ] Write API docs; build media processing
