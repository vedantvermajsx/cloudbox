import { TYPES } from './types.js';
import { extensionOf } from './extensionOf.js';

export function typeOf(filename) {
  const extension = extensionOf(filename);
  return Object.hasOwn(TYPES, extension) ? TYPES[extension] : null;
}
