import { join } from 'node:path';
import { tmpdir } from 'node:os';

/** Allowed targets. Images: longest side in px. Videos: shorter side in px (720 = "720p", also for portrait clips). */
export const PRESETS = { image: [640, 1280, 1920], video: [360, 480, 720, 1080] };
export const AUTO_IMAGE_VARIANTS = { micro: 64, thumb: 320 };
export const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif']; // svg and animated gif are not resized
export const VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
// Force the demuxer so a crafted file can never be sniffed as a playlist that points at other files or URLs.
export const DEMUXERS = { mp4: 'mov,mp4,m4a,3gp,3g2,mj2', mov: 'mov,mp4,m4a,3gp,3g2,mj2', webm: 'matroska,webm', mkv: 'matroska,webm', avi: 'avi' };
export const MAX_VIDEO_SECONDS = 10 * 60;
export const VIDEO_TIMEOUT_MS = 10 * 60_000;
export const IMAGE_TIMEOUT_S = 60;
export const IMAGE_MAX_PIXELS = 100_000_000;
export const MAX_OUTPUT_BYTES = 100 * 1024 ** 2;
export const MAX_ACTIVE_JOBS_PER_USER = 4; // room for every size of one file at once (the largest preset set)
export const JOB_MAX_ATTEMPTS = 2;
export const JOB_RETENTION_MS = 7 * 24 * 3600_000;
export const WORK_DIR = join(tmpdir(), 'cloudbox-processing');

export const supports = (category, ext) => (category === 'image' ? IMAGE_EXTS : category === 'video' ? VIDEO_EXTS : []).includes(ext);

export const outputExtension = (category, ext) => (category === 'video' ? 'mp4' : ext);

export const variantLabel = (category, resolution) => `${resolution}${category === 'video' ? 'p' : 'px'}`;

export const estimateJobBytes = (category, sourceSize, resolution) => {
  const ratio = category === 'video' ? resolution / 1080 : resolution / 1920;
  return Math.min(MAX_OUTPUT_BYTES, Math.max(1, Math.round(sourceSize * Math.min(1, ratio))));
};

export function outputName(originalName, category, resolution) {
  const ext = originalName.split('.').pop().toLowerCase();
  const base = originalName.slice(0, -(ext.length + 1)).slice(0, 200);
  return `${base}-${variantLabel(category, resolution)}.${outputExtension(category, ext)}`;
}

/** q_auto levels on one JPEG-like 1-100 scale. Each encoder maps it to its own scale below. */
export const QUALITY_LEVELS = { eco: 55, low: 65, good: 78, best: 88 };
export const DEFAULT_QUALITY = 'good';

/**
 * One quality scale for every format: q is "JPEG-equivalent" (1-100). WebP and AVIF need lower encoder numbers than
 * JPEG for a similar-looking picture, so the same q gives a similar look in each format instead of a bigger file.
 * The ratios were checked with SSIM on a photo-like image: at q_auto:good WebP scored higher than mozjpeg and was a little
 * smaller; AVIF was about half the size at a slightly lower SSIM. They are an approximation, not a guarantee.
 */
export const imageQuality = (format, q) => {
  const n = Math.round(typeof q === 'number' ? q : QUALITY_LEVELS[q]);
  if (format === 'avif') return Math.max(1, Math.min(100, Math.round(n * 0.66)));
  if (format === 'webp') return Math.max(1, Math.min(100, Math.round(n * 0.95)));
  return Math.max(1, Math.min(100, n));
};

/** x264 CRF (lower = better): q100 -> 18, q78 (q_auto:good) -> 25, q50 -> 33. */
export const videoCrf = q => {
  const n = typeof q === 'number' ? q : QUALITY_LEVELS[q];
  return Math.round(18 + (100 - n) * 0.3);
};
/** VP9 needs a higher CRF number for the same look (23 in x264 is about 31 in VP9). */
export const vp9Crf = q => Math.min(63, Math.round(videoCrf(q) * 1.35));

/** What a brand-new user gets: the smallest size of each kind. Everything else is opt-in from Settings. */
export const DEFAULT_SELECTED = { image: [PRESETS.image[0]], video: [PRESETS.video[0]] };

const clean = (list, allowed) => [...new Set(list.filter(n => allowed.includes(n)))].sort((a, b) => a - b);

/** The presets a user asked for. A missing list means the default; an explicit (even empty) list is honored as-is. */
export function selectedPresets(category, settings) {
  const chosen = settings?.[category];
  if (!Array.isArray(chosen)) return [...DEFAULT_SELECTED[category]];
  return clean(chosen, PRESETS[category] || []);
}

/** The user's media settings with defaults filled in, ready to send to the client. */
export function settingsView(settings) {
  return {
    image: Array.isArray(settings?.image) ? clean(settings.image, PRESETS.image) : [...DEFAULT_SELECTED.image],
    video: Array.isArray(settings?.video) ? clean(settings.video, PRESETS.video) : [...DEFAULT_SELECTED.video],
    // Opt-in, off by default. Only true when the user explicitly enabled content analysis.
    aiContentAccess: settings?.aiContentAccess === true,
  };
}

/** Keeps only known presets from an incoming update. Only the categories present in the body are returned. */
export function sanitizeSettings(input = {}) {
  const out = {};
  for (const category of Object.keys(PRESETS)) {
    if (Array.isArray(input[category])) out[category] = clean(input[category], PRESETS[category]);
  }
  if (typeof input.aiContentAccess === 'boolean') out.aiContentAccess = input.aiContentAccess;
  return out;
}
