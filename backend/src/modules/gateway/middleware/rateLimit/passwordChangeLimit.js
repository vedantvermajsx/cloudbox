import { make } from './make.js';
import { HOUR } from './shared.js';

export const passwordChangeLimit = make(20, HOUR, { keyGenerator: req => req.userId });
