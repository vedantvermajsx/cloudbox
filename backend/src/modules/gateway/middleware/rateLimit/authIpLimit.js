import { make } from './make.js';
import { HOUR } from './shared.js';

// one shared counter each, so switching between auth endpoints does not reset the allowance
export const authIpLimit = make(20, HOUR);
