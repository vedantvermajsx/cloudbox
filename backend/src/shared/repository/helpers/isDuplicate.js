/** Duplicate unique-index error, without leaking MongoDB error codes into services. */
export const isDuplicate = e => e?.code === 11000;
