import { make } from './make.js';
import { HOUR } from './shared.js';

export const convertLimit = make(30, HOUR, { keyGenerator: req => req.userId });
