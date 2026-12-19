// Config for the CloudBox query engine. It shares only MongoDB (the `ai_index` collection) and the CLIP
// model name with the vision indexer: AI_CLIP_MODEL must be identical on both, or query vectors will not
// be comparable with the stored image vectors.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.env.MONGODB_URI && typeof process.loadEnvFile === 'function') {
  const envPath = new URL('../../.env', import.meta.url);
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}
const e = process.env;
const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
// '' or '/api' — never a bare slash or a trailing one.
const basePath = (v) => {
  const s = String(v || '').trim().replace(/^\/+|\/+$/g, '');
  return s ? `/${s}` : '';
};

const workDir = e.AI_WORK_DIR || fileURLToPath(new URL('../../.work/', import.meta.url));
const clipModel = e.AI_CLIP_MODEL || 'Xenova/clip-vit-base-patch32';
// Text-tower weights shipped with the deployment (`npm run fetch-model` fills ./models and writes the
// marker last, so a half-finished bundle is ignored instead of half-used). Avoids any model download at boot.
const bundledModelDir = fileURLToPath(new URL('../../models/', import.meta.url));
const modelBundled = existsSync(join(bundledModelDir, '.complete')) && existsSync(join(bundledModelDir, clipModel));

export const config = {
  mongoUri: e.MONGODB_URI,
  clipModel,
  // Meaning-search relevance gate. A row matches outright when a tag or the text contains a typed word
  // (a lexeme hit). Otherwise it can only match by meaning, and only when the whole result set has a
  // confident best match: the top CLIP cosine must reach `confidence`, and the kept rows are the ones
  // within `gap` of it. Raise `confidence` / lower `gap` to be stricter; lower / raise to be looser.
  search: {
    confidence: num(e.AI_SEARCH_CONFIDENCE, 0.25),
    gap: num(e.AI_SEARCH_GAP, 0.03),
    // How long one owner's index rows are reused between queries (0 = always read MongoDB). A file that
    // was just analysed can take this long to show up in search results.
    cacheMs: num(e.AI_INDEX_CACHE_MS, 30_000),
    cacheOwners: num(e.AI_INDEX_CACHE_OWNERS, 20),
  },
  workDir,
  bundledModelDir,
  cacheDir: modelBundled ? bundledModelDir : e.AI_CACHE_DIR || join(workDir, 'hf-cache'),
  mongo: {
    maxPoolSize: num(e.MONGO_MAX_POOL, 5),
    minPoolSize: num(e.MONGO_MIN_POOL, 1),
    serverSelectionTimeoutMS: num(e.MONGO_SELECT_TIMEOUT_MS, 8000),
  },
  server: {
    host: e.AI_HOST || '127.0.0.1',
    // PORT wins when the host assigns one (most PaaS routers target it); otherwise AI_PORT, then 4100.
    port: num(e.PORT || e.AI_PORT, 4100),
    // e.g. '/api' for https://detectorrag.enzonic.dev/api
    basePath: basePath(e.AI_BASE_PATH),
    // Shared secret the API sends as x-ai-token. Every /query without it is refused.
    token: e.AI_QUERY_TOKEN,
    maxBodyBytes: num(e.AI_MAX_BODY_BYTES, 64 * 1024),
  },
};
