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
