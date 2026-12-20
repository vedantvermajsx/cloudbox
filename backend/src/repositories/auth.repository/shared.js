export const SESSION_CACHE_TTL = 30_000;
export const sessionCacheKey = (sessionId) => `session:${sessionId}`;
export const liveOtpFilter = (email, purpose) => ({ email, purpose, expiresAt: { $gt: new Date() } });
