import { QUALITY_LEVELS } from './constants.js';

export function imageQuality(format, quality) {
  const baseScore = Math.round(typeof quality === 'number' ? quality : QUALITY_LEVELS[quality]);
  if (format === 'avif') return Math.max(1, Math.min(100, Math.round(baseScore * 0.66)));
  if (format === 'webp') return Math.max(1, Math.min(100, Math.round(baseScore * 0.95)));
  return Math.max(1, Math.min(100, baseScore));
}
