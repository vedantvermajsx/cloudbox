// Central config for the CloudBox AI worker. Everything is env-driven so model names and thresholds can
// be tuned without code changes. This package talks to MongoDB directly; the API never imports it — the
// only contract between the two is the shape of the `Asset`/`User` documents.
import { existsSync } from 'node:fs';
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

export const config = {
  mongoUri: e.MONGODB_URI,
  // Same Filebase bucket as the API, read-only here: the worker streams objects to disk and back out.
  storage: {
    endpoint: e.FILEBASE_ENDPOINT || 'https://s3.filebase.io',
    region: e.FILEBASE_REGION || 'auto',
    bucket: e.FILEBASE_BUCKET,
    accessKey: e.FILEBASE_ACCESS_KEY,
    secretKey: e.FILEBASE_SECRET_KEY,
  },
  // Safety scan. The code is kept but the scan is OFF for now: the worker does not load the NSFW model
  // or scan anything unless AI_NSFW_ENABLED=true. Today only the opt-in content analysis / meaning search
  // runs. It stores only ai.nsfwScore and ai.flagged — never tags, embeddings or text.
  nsfw: {
    enabled: e.AI_NSFW_ENABLED === 'true',
    model: e.AI_NSFW_MODEL || 'Xenova/nsfw-image-detection',
    // Above this probability a file is flagged for review (never auto-deleted).
    threshold: num(e.AI_NSFW_THRESHOLD, 0.7),
  },
  // Content analysis + meaning search: OPT-IN via the owner's settings.aiContentAccess. Images -> CLIP
  // image embedding + tags; documents -> text + embedding + keyword tags; videos -> averaged frames.
  content: {
    clipModel: e.AI_CLIP_MODEL || 'Xenova/clip-vit-base-patch32',
    textLimit: num(e.AI_TEXT_LIMIT, 5000),
    videoFrames: num(e.AI_VIDEO_FRAMES, 3),
    maxTags: num(e.AI_MAX_TAGS, 8),
    // Hard limits so a hostile or simply huge object is never expanded in memory: anything above the byte
    // cap is skipped before it is downloaded, a PDF is only read up to the page cap, an image is refused
    // above the pixel cap (a small file can decode into a gigapixel bitmap), and a document container is
    // refused when its declared uncompressed size is past the expansion cap. The byte cap matches the
    // largest object an account can hold (90 MiB), so no legitimate upload is skipped — it exists to catch
    // an object that is far larger than the upload ceiling allows. The pixel cap is deliberately loose:
    // images are downscaled before embedding, so it only refuses a decompression bomb, well above any
    // photo that could fit under the byte cap.
    maxBytes: num(e.AI_MAX_BYTES, 90 * 1024 * 1024),
    maxPdfPages: num(e.AI_MAX_PDF_PAGES, 50),
    maxPixels: num(e.AI_MAX_PIXELS, 100_000_000),
    maxExpandedBytes: num(e.AI_MAX_EXPANDED_BYTES, 200 * 1024 * 1024),
  },
  // Near-duplicate detection (embedding cosine) is only offered when content analysis is on.
  duplicates: { nearSimilarity: num(e.AI_NEAR_DUPLICATE_SIMILARITY, 0.95) },
  // Inference must never delay thumbnails/email, so it runs on its own queue with a concurrency of 1.
  queue: { concurrency: num(e.AI_QUEUE_CONCURRENCY, 1) },
  // The worker re-scans MongoDB for work instead of being called by the API (decoupled processes).
  reconcile: {
    intervalMs: num(e.AI_RECONCILE_INTERVAL_MS, 30_000),
    batchSize: num(e.AI_RECONCILE_BATCH, 25),
    // A job that runs longer than this is considered stuck and is retried on the next sweep.
    staleJobMs: num(e.AI_JOB_STALE_MS, 10 * 60_000),
  },
  workDir: e.AI_WORK_DIR || fileURLToPath(new URL('../../.work/', import.meta.url)),
  // The API calls this to turn a text query into matching object ids (the backend then hydrates them).
  // `basePath` matches wherever the host publishes it, e.g. '/api' for https://detectorrag.enzonic.dev/api.
  // AI_QUERY_TOKEN is the shared secret the API sends as x-ai-token; the API is the only permitted caller,
  // so a request without it is always refused — set the same value on both processes.
  server: {
    host: e.AI_HOST || '127.0.0.1',
    // PORT wins when the host assigns one (most PaaS routers target it); otherwise AI_PORT, then 4100.
    port: num(e.PORT || e.AI_PORT, 4100),
    basePath: basePath(e.AI_BASE_PATH),
    token: e.AI_QUERY_TOKEN,
  },
};
