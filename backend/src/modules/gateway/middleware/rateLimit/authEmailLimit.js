import { make } from './make.js';
import { HOUR } from './shared.js';
import { byEmail } from './byEmail.js';

export const authEmailLimit = make(20, HOUR, { keyGenerator: byEmail });
