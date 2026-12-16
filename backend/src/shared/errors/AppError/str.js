import { fail } from './fail.js';

/** Accept only strings, which also blocks MongoDB operator injection. */
export const str = (v, name, max = 200) => typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : fail(400, `Invalid ${name}`);
