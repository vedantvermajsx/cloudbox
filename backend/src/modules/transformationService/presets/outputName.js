import { variantLabel } from './variantLabel.js';
import { outputExtension } from './outputExtension.js';

export function outputName(originalName, category, resolution) {
  const ext = originalName.split('.').pop().toLowerCase();
  const base = originalName.slice(0, -(ext.length + 1)).slice(0, 200);
  return `${base}-${variantLabel(category, resolution)}.${outputExtension(category, ext)}`;
}
