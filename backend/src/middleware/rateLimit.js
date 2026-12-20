import { createLimiter } from './rateLimit/createLimiter.js';
import { getEmailKey } from './rateLimit/getEmailKey.js';

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const apiLimit = createLimiter(600, 15 * MINUTE);
export const authIpLimit = createLimiter(20, HOUR);
export const authEmailLimit = createLimiter(20, HOUR, { keyGenerator: getEmailKey });
export const loginEmailIpLimit = createLimiter(20, HOUR, {
  keyGenerator: (request) => `${request.ip}:${getEmailKey(request)}`,
});
export const otpSendLimit = createLimiter(5, HOUR, { keyGenerator: getEmailKey });
export const passwordChangeLimit = createLimiter(20, HOUR, { keyGenerator: (request) => request.userId });
export const logoutLimit = createLimiter(30, 15 * MINUTE);
export const challengeLimit = createLimiter(5, MINUTE, {
  message: { message: 'Too many challenge requests. Try again shortly.' },
});
export const convertLimit = createLimiter(30, HOUR, { keyGenerator: (request) => request.userId });
export const mediaLimit = createLimiter(3000, 15 * MINUTE);
export const contactIpLimit = createLimiter(3, DAY, {
  message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' },
});
export const contactEmailLimit = createLimiter(3, DAY, {
  keyGenerator: getEmailKey,
  message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' },
});
