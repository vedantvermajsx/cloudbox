import rateLimit from 'express-rate-limit';

const make = (limit, windowMs, extra) => rateLimit({ windowMs, limit, standardHeaders: 'draft-7', legacyHeaders: false,
  message: { message: 'Too many requests. Try again later (limit resets within an hour).' }, ...extra });

export const apiLimit = make(600, 15 * 60_000);

const HOUR = 3600_000;
const DAY = 24 * HOUR;

// one shared counter each, so switching between auth endpoints does not reset the allowance
export const authIpLimit = make(20, HOUR);

const byEmail = req => String(req.body.email).trim().toLowerCase();

export const authEmailLimit = make(20, HOUR, { keyGenerator: byEmail });

export const loginEmailIpLimit = make(20, HOUR, { keyGenerator: req => `${req.ip}:${byEmail(req)}` });

export const otpSendLimit = make(5, HOUR, { keyGenerator: byEmail });

export const passwordChangeLimit = make(20, HOUR, { keyGenerator: req => req.userId });

export const logoutLimit = make(30, 15 * 60_000);

// A single caller may ask for a challenge 5 times per minute. The store
// (see services/altcha.service.js) keeps the challenges ready, so this only caps
// how often one caller may draw from it.
export const challengeLimit = make(5, 60_000, { message: { message: 'Too many challenge requests. Try again shortly.' } });

export const convertLimit = make(30, HOUR, { keyGenerator: req => req.userId });

// Separate from apiLimit: a page of thumbnails must not use up the quota of the JSON API. Cache hits are cheap; the
// expensive misses are bounded by the concurrency lanes in the media engine.
export const mediaLimit = make(3000, 15 * 60_000);

export const contactIpLimit = make(3, DAY, { message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' } });

export const contactEmailLimit = make(3, DAY, { keyGenerator: byEmail, message: { message: 'Daily contact limit of 3 messages reached. Try again tomorrow.' } });
