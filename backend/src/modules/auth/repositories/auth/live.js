export const live = (email, purpose) => ({ email, purpose, expiresAt: { $gt: new Date() } });
