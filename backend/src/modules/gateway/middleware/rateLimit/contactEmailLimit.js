import { make } from './make.js';
import { DAY } from './shared.js';
import { byEmail } from './byEmail.js';

export const contactEmailLimit = make(3, DAY, { keyGenerator: byEmail, message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' } });
