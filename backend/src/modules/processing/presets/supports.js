import { IMAGE_EXTS, VIDEO_EXTS } from './shared.js';

export const supports = (category, ext) => (category === 'image' ? IMAGE_EXTS : category === 'video' ? VIDEO_EXTS : []).includes(ext);
