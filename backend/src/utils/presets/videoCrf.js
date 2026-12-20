import { QUALITY_LEVELS } from './constants.js';

export function videoCrf(quality) {
  const baseScore = typeof quality === 'number' ? quality : QUALITY_LEVELS[quality];
  return Math.round(18 + (100 - baseScore) * 0.3);
}
