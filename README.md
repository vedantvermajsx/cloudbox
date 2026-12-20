# CloudBox

Cloud file storage with AI search. You upload files, the app stores them in object storage, derives
previews and metadata, and (opt-in) indexes their contents so you can search by *meaning* — type
"flower" and get back a screenshot that never had that word in its name.

Four apps live in this repo. The two AI pieces are split so the heavy indexing work and the small,
latency-sensitive query path can be deployed (and scaled) separately.

| App | What it is | Talks to |
| --- | --- | --- |
| `backend/` | The API. Auth, uploads, asset listing, sharing, quotas. | MongoDB, Filebase (S3), the query engine |
| `frontend/` | The web app (React + Vite). | the backend |
| `vision/` | The indexer. Analyses assets and writes the search index. | MongoDB, Filebase |
| `queryengine/` | The query service. Turns a text query into matching object ids. | MongoDB |

## How a search works

```
frontend  GET /api/assets?search=flower&semantic=1
   -> backend        verifies the user, checks their "AI content access" setting
   -> queryengine    POST /api/query { ownerId, text }   (header: x-ai-token)
                     embeds the text with CLIP, compares it to the indexed image vectors,
                     returns the matching object ids
   -> backend        loads those assets in the AI's order and returns them
```

If the engine is unreachable, the backend falls back to a plain name search and reports
`aiSearchAvailable: false` — the page still works, it just isn't semantic.

The index the engine reads is written by `vision`:

```
vision   sweeps MongoDB for assets with no `ai` data
   -> downloads the file from Filebase
   -> CLIP image embedding + tags (documents: extracted text; zip: the text of its text-like entries;
      optional NSFW score)
   -> writes the `ai_index` collection
```

## Requirements

- Node.js >= 20
- A MongoDB database (both the app and the AI services use it)
- A Filebase (S3-compatible) bucket for file storage
- For the AI services: ~200 MB of RAM each while a model is resident

## Getting started

Install and run each app from its own folder. `backend`, `vision` and `queryengine` read a `.env` in
their folder; `frontend` reads Vite env vars (`.env` with `VITE_` prefixes).

### 1. backend

```bash
cd backend
npm install
npm run dev      # node --watch; listens on :3000, API under /api
```

Required in production (`src/config/env.js` refuses to boot without them): `MONGODB_URI`,
`JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` (different, ≥ 32 chars), `CLIENT_URL`, `TRUST_PROXY`, the
`EMAILJS_*` keys, `ALTCHA_HMAC_SECRET`, and the `FILEBASE_*` keys. To enable AI search also set:

```dotenv
AI_QUERY_URL=https://queryengine.example.com/api   # must include the engine's base path
AI_QUERY_TOKEN=<same value as the engine's AI_QUERY_TOKEN>
AI_QUERY_TIMEOUT_MS=20000                          # allow for a cold start on the first query
```

`AI_QUERY_URL` is the address of the query engine, base path included, because the backend posts to
`${AI_QUERY_URL}/query`.

### 2. frontend

```bash
cd frontend
npm install
npm run dev      # vite, http://localhost:5173
```

```dotenv
VITE_API_URL=http://localhost:3000/api
```

### 3. vision (indexer)

```bash
cd vision
npm install && npm run fetch-model   # fetch-model pre-downloads the CLIP weights into ./models
npm start
```

Reads assets from Filebase and writes the index. It serves no queries; it exposes status endpoints
only. It needs to reach MongoDB and Filebase — it does **not** have to run on the same host as the
others.

### 4. queryengine (query service)

```bash
cd queryengine
npm install && npm run fetch-model   # bundles only the CLIP text tower (~65 MB)
npm start
```

```dotenv
MONGODB_URI=<same database as the backend>
AI_QUERY_TOKEN=<shared secret; the backend sends it as x-ai-token>
AI_CLIP_MODEL=Xenova/clip-vit-base-patch32
PORT=4100
AI_BASE_PATH=/api
```

Endpoints: `GET /` and `GET /api/health` (probes), `GET /api/model` (download progress),
`POST /api/query` (needs the token). A query that arrives before MongoDB is connected returns
`503` with `Retry-After`.

## The CLIP model

Both AI services embed into one shared CLIP space (`Xenova/clip-vit-base-patch32`, `q8`): `vision` runs
the **image** tower, `queryengine` runs the **text** tower. They only agree if
**`AI_CLIP_MODEL` is identical on both** — change one and old vectors stop matching, so the index has to
be rebuilt.

`npm run fetch-model` downloads the weights into `./models` at build time and writes a `.complete`
marker *last*, so a half-finished download is ignored instead of half-used. At runtime the services load
from that folder and never touch the network. Most hosts can run the build step; if a host can't reach
the model CDN, it will hang on the download instead of failing fast.

`npm install` pulls in `sharp` (via `@huggingface/transformers`), so both AI apps keep `node-addon-api`
and an `.npmrc`, and set `SHARP_IGNORE_GLOBAL_LIBVIPS=1` while installing — otherwise `sharp` prefers the
host's system libvips and falls back to a source build that fails.

## How vision schedules its work

The queue is in memory and MongoDB is the durable backlog, so a restart loses nothing. Each sweep
looks for unanalysed assets and behaves adaptively:

- found nothing → wait `AI_RECONCILE_IDLE_MS` (default 10 min) before looking again;
- found work → queue up to `AI_RECONCILE_BATCH` items, wait for the queue to drain, then wait
  `AI_RECONCILE_ACTIVE_MS` before the next sweep.

Tune those two knobs to trade promptness for load. `vision/.env.example` lists all of its variables.

## Notes and gotchas

- **Env files are only loaded if the host didn't already set `MONGODB_URI`.** If your host injects env
  vars (most PaaS do), the folder's `.env` is skipped entirely — put every variable in the host's
  settings, not just in the file.
- **The query token must match on both sides, byte for byte.** If the engine has `AI_QUERY_TOKEN` unset
  it refuses *every* request; if the backend's token is missing the engine returns `401`.
- **Semantic search is per-user opt-in.** The backend skips the engine entirely unless the signed-in
  user has `settings.aiContentAccess === true`.
- **Queries are cached per owner** for `AI_INDEX_CACHE_MS` (default 30 s in the engine), so a file
  analysed just now can take that long to appear in results. Set it to `0` to disable.
- **`ai.flagged`** on an asset only exists when NSFW scanning is on (`AI_NSFW_ENABLED=true`). With it
  off, the safety scan never runs and the field is simply absent.
- `AI_SEARCH_CONFIDENCE` (0.25) and `AI_SEARCH_GAP` (0.03) are the relevance gates: the top result must
  reach the confidence, and the rest are kept if they're within the gap of it. Raise/lower to taste.
