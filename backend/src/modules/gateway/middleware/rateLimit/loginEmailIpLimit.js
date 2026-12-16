import { make } from './make.js';
import { HOUR } from './shared.js';
import { byEmail } from './byEmail.js';

export const loginEmailIpLimit = make(20, HOUR, { keyGenerator: req => `${req.ip}:${byEmail(req)}` });
