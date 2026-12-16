import { make } from './make.js';
import { DAY } from './shared.js';

export const contactIpLimit = make(3, DAY, { message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' } });
