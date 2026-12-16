import { make } from './make.js';
import { HOUR } from './shared.js';
import { byEmail } from './byEmail.js';

export const otpSendLimit = make(5, HOUR, { keyGenerator: byEmail });
