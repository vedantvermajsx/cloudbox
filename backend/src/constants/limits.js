export const DAILY_BYTES = 100 * 1024 ** 2;
export const STORAGE_BYTES = 500 * 1024 ** 2; // per user
export const GLOBAL_STORAGE_BYTES = Number(process.env.GLOBAL_STORAGE_BYTES) || 4.5 * 1024 ** 3; // headroom on a 5 GB bucket
export const UPLOAD_TTL = 15 * 60; // seconds
export const LINK_TTLS = [3600, 86400, 604800];
export const PENDING_SIGNUP_MS = 15 * 60_000;
export const UPLOAD_CLEANUP_GRACE_MS = 60 * 60_000; // a PUT started just before expiry can finish later
