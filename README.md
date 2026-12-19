# CloudBox AI — split into two services

```
vision/        indexer. Reads assets from Filebase, makes CLIP image embeddings + tags + document text,
               writes the `ai_index` collection in MongoDB. Serves NO queries (status endpoints only).
queryengine/   query service. POST /query { ownerId, text } -> { ids }. Loads only the CLIP TEXT tower
               and reads `ai_index`. Small and fast to cold-start.
```

They share only MongoDB and the CLIP model id. **`AI_CLIP_MODEL` must be identical in both** (and both use
`q8`), otherwise text vectors and image vectors are not comparable and results go wrong.

## queryengine (put this on Enzonic)
- Build:  `npm install && npm run fetch-model`  (bundles the text tower into ./models; no download at boot)
- Start:  `npm start`
- Env:    see `queryengine/.env.example` (`MONGODB_URI`, `AI_QUERY_TOKEN`, `PORT`, `AI_BASE_PATH`)
- `npm install` still pulls in sharp (a dependency of @huggingface/transformers), so `.npmrc` and
  `node-addon-api` are kept to avoid the earlier sharp build failure. It is never loaded at runtime.
- Boot order: HTTP listens first (probe on `/` answers immediately) -> Mongo + model load in parallel.
  A `/query` that arrives before Mongo is connected gets `503` + `Retry-After: 2`; make the API caller
  retry once and use a timeout of 10-15 s.
- Per-owner index rows are cached `AI_INDEX_CACHE_MS` (default 30 s). New files can take that long to
  appear in results; set it to 0 to disable.

## vision (always-on process, or a periodic job)
- Build:  `npm install && npm run fetch-model`
- Start:  `npm start`
- Env:    see `vision/.env.example` (Mongo, Filebase, `AI_CLIP_MODEL`)
- Sweeps MongoDB every 30 s for unanalysed assets; the queue is in memory and the database is the
  durable backlog, so a restart loses nothing. Does not need to run on the same host as queryengine,
  only to reach MongoDB and Filebase.

## Changes beyond the split
- A failed model load is no longer cached forever (previously every later query re-threw until restart).
- Query errors are logged; server errors return 500 (bad JSON 400, oversized body 413) instead of 400.
- Query log now shows `lexeme=`, `best=` (top cosine) and `confident=` so wrong results can be diagnosed.
- Relevance thresholds are unchanged (`AI_SEARCH_CONFIDENCE=0.25`, `AI_SEARCH_GAP=0.03`).
