import { TYPES } from './shared.js';
import { extensionOf } from './extensionOf.js';

export const typeOf = name => Object.hasOwn(TYPES, extensionOf(name)) ? TYPES[extensionOf(name)] : null;
