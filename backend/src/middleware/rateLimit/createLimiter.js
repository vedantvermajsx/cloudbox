import rateLimit from 'express-rate-limit';

export function createLimiter(limit, windowMs, options = {}) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message: 'Too many requests. Try again later (limit resets within an hour).' },
    ...options,
  });
}
