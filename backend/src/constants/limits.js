export const DAILY_BYTES = 100 * 1024 ** 2;
export const STORAGE_BYTES = 500 * 1024 ** 2;
export const GLOBAL_STORAGE_BYTES = Number(process.env.GLOBAL_STORAGE_BYTES) || 4.5 * 1024 ** 3;
export const UPLOAD_TTL = 15 * 60;
export const LINK_TTLS = [3600, 86400, 604800];
export const PENDING_SIGNUP_MS = 15 * 60_000;
export const UPLOAD_CLEANUP_GRACE_MS = 60 * 60_000;
