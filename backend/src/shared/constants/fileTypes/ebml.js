import { at } from './at.js';

export const ebml = b => at(b, 0, '\x1a\x45\xdf\xa3');
