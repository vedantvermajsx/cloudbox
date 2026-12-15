import rateLimit from 'express-rate-limit';
const HOUR = 3600_000;
const make = (limit, windowMs, extra) => rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many requests. Try again later (limit resets within an hour).' }, ...extra });
const byEmail = req => String(req.body.email).trim().toLowerCase();
export const apiLimit = make(600, 15 * 60_000);
// one shared counter each, so switching between auth endpoints does not reset the allowance
export const authIpLimit = make(20, HOUR);
export const authEmailLimit = make(20, HOUR, { keyGenerator: byEmail });
export const loginEmailIpLimit = make(20, HOUR, { keyGenerator: req => `${req.ip}:${byEmail(req)}` });
export const otpSendLimit = make(5, HOUR, { keyGenerator: byEmail });
export const passwordChangeLimit = make(20, HOUR, { keyGenerator: req => req.userId });
export const logoutLimit = make(30, 15 * 60_000);
export const convertLimit = make(30, HOUR, { keyGenerator: req => req.userId });
