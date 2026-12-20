import { videoCrf } from './videoCrf.js';

export function vp9Crf(quality) {
  return Math.min(63, Math.round(videoCrf(quality) * 1.35));
}
