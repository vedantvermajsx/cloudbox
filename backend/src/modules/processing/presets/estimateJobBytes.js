import { MAX_OUTPUT_BYTES } from './shared.js';

export const estimateJobBytes = (category, sourceSize, resolution) => {
  const ratio = category === 'video' ? resolution / 1080 : resolution / 1920;
  return Math.min(MAX_OUTPUT_BYTES, Math.max(1, Math.round(sourceSize * Math.min(1, ratio))));
};
