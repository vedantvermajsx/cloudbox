import { at } from './at.js';

export const id3 = b => at(b, 0, 'ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
