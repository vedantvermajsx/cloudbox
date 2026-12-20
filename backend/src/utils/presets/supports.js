import { IMAGE_EXTS, VIDEO_EXTS } from './constants.js';

export function supports(category, extension) {
  const allowed = category === 'image' ? IMAGE_EXTS : category === 'video' ? VIDEO_EXTS : [];
  return allowed.includes(extension);
}
