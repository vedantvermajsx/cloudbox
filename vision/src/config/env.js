// Central config for the CloudBox AI worker. Everything is env-driven so model names and thresholds can
// be tuned without code changes. This package talks to MongoDB directly; the API never imports it — the
// only contract between the two is the shape of the `Asset`/`User` documents.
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
// Scratch space for in-flight downloads. On a serverless host the package dir is a read-only mount, so
// this and the model cache must point somewhere writable (e.g. /tmp) or every job dies with ENOENT.
const workDir = e.AI_WORK_DIR || fileURLToPath(new URL('../../.work/', import.meta.url));
const clipModel = e.AI_CLIP_MODEL || 'Xenova/clip-vit-base-patch32';
// The CLIP weights can be shipped with the deployment instead of downloaded at boot (`npm run
// fetch-model` fills ./models and writes the marker). That is the only thing that works on a host whose
// egress cannot reach HuggingFace's blob CDN: the fetch there never delivers a byte, so the cache stays
// empty and every cold start starts over. The marker is written last, so a half-finished bundle is
// ignored rather than half-used.
const bundledModelDir = fileURLToPath(new URL('../../models/', import.meta.url));
const modelBundled = existsSync(join(bundledModelDir, '.complete')) && existsSync(join(bundledModelDir, clipModel));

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
    clipModel,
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
    // A ZIP is read one entry at a time: the whole archive is refused when its declared expansion is past
    // maxExpandedBytes, and any single text entry larger than this is skipped rather than inflated. Both
    // bounds are what keep a "zip bomb" out of memory.
    maxZipEntryBytes: num(e.AI_MAX_ZIP_ENTRY_BYTES, 1024 * 1024),
  },
  // Near-duplicate detection (embedding cosine) is only offered when content analysis is on.
  duplicates: { nearSimilarity: num(e.AI_NEAR_DUPLICATE_SIMILARITY, 0.95) },
  // Inference must never delay thumbnails/email, so it runs on its own queue with a concurrency of 1.
  queue: { concurrency: num(e.AI_QUEUE_CONCURRENCY, 1) },
  // The worker re-scans MongoDB for work instead of being called by the API (decoupled processes).
  reconcile: {
    // A sweep that found nothing goes quiet for this long before it looks again. AI_RECONCILE_INTERVAL_MS
    // is accepted as an alias (older .env files use it) for the same idle cooldown.
    idleMs: num(e.AI_RECONCILE_IDLE_MS || e.AI_RECONCILE_INTERVAL_MS, 10 * 60_000),
    // A sweep that queued work waits for the queue to drain, then pauses this long before looking again.
    activeMs: num(e.AI_RECONCILE_ACTIVE_MS, 2_000),
    batchSize: num(e.AI_RECONCILE_BATCH, 25),
    // A job that runs longer than this is considered stuck and is retried on the next sweep.
    staleJobMs: num(e.AI_JOB_STALE_MS, 10 * 60_000),
  },
  workDir,
  bundledModelDir,
  // Where transformers.js reads (and, when it is not bundled, downloads) the CLIP weights. A complete
  // bundle wins outright: the weights are already on disk, so nothing is fetched at runtime and no
  // writable cache is needed. Otherwise AI_CACHE_DIR, and failing that a dir under the writable work dir.
  cacheDir: modelBundled ? bundledModelDir : e.AI_CACHE_DIR || join(workDir, 'hf-cache'),
  // Tiny status server (liveness `/`, `/health`, `/queue`, `/model`). Queries live in ../queryengine.
  server: {
    host: e.AI_HOST || '127.0.0.1',
    // PORT wins when the host assigns one (most PaaS routers target it); otherwise AI_PORT, then 4100.
    port: num(e.PORT || e.AI_PORT, 4100),
    basePath: basePath(e.AI_BASE_PATH),
  },
};
