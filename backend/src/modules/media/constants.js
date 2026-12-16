import { join } from 'node:path';
import { tmpdir } from 'node:os';

const num = (v, fallback) => (v !== undefined && v !== '' && Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : fallback);
const e = process.env;

/** Bump when an encoder setting changes, so old cached derivatives are not served. */
export const PIPELINE_VERSION = 1;

export const MEDIA = {
  // Derived files are a cache: they can be deleted at any time and rebuilt from the original.
  CACHE_DIR: e.MEDIA_CACHE_DIR || join(tmpdir(), 'cloudbox-media-cache'),
  CACHE_BYTES: num(e.MEDIA_CACHE_MB, 512) * 1024 ** 2,
  // The host is small and shares its CPU with the upload converter, so the defaults are deliberately low.
  IMAGE_CONCURRENCY: Math.max(1, num(e.MEDIA_IMAGE_CONCURRENCY, 2)),
  IMAGE_QUEUE: num(e.MEDIA_IMAGE_QUEUE, 40),
  VIDEO_CONCURRENCY: Math.max(1, num(e.MEDIA_VIDEO_CONCURRENCY, 1)),
  VIDEO_QUEUE: num(e.MEDIA_VIDEO_QUEUE, 4),
  // How long a request waits for a video to finish before it is sent the original and the work continues in the background.
  VIDEO_WAIT_MS: num(e.MEDIA_VIDEO_WAIT_MS, 6000),
  MAX_AGE: num(e.MEDIA_MAX_AGE, 86400), // seconds a CDN/browser may keep a public derivative
  LINK_MAX_AGE: 300,                    // share links expire, so their copies must not outlive them by much
  // Per client IP: how many *new* variants (cache misses) may be built per window. Hits are free.
  MISSES_PER_WINDOW: num(e.MEDIA_MISSES_PER_10_MIN, 600),
  MISS_WINDOW_MS: 10 * 60_000,
  FAIL_MEMO_MS: 5 * 60_000,             // a file that cannot be converted is not retried for this long
  BUSY_MEMO_MS: 10_000,                 // same for unexpected errors, so an outage is not hammered
};

/** Hard ceilings. Larger requests are clamped, never rejected, so URLs from other tools keep working. */
export const MAX_IMAGE_SIDE = 4096;
export const MAX_VIDEO_SIDE = 1920;
export const MAX_CLIP_SECONDS = 300;
export const MAX_DPR = 3;

export const IMAGE_OUT = ['jpg', 'png', 'webp', 'avif'];
export const VIDEO_OUT = ['mp4', 'webm'];
export const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm' };
