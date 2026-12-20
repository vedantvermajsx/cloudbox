import { outputExtension } from './outputExtension.js';
import { variantLabel } from './variantLabel.js';

export function outputName(originalName, category, resolution) {
  const extension = originalName.split('.').pop().toLowerCase();
  const baseName = originalName.slice(0, -(extension.length + 1)).slice(0, 200);
  return `${baseName}-${variantLabel(category, resolution)}.${outputExtension(category, extension)}`;
}
