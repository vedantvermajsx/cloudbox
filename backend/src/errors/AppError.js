export class AppError extends Error { constructor(status, message) { super(message); this.status = status; } }

export const fail = (status, message) => { throw new AppError(status, message); };

/** Accept only strings, which also blocks MongoDB operator injection. */
export const str = (v, name, max = 200) => typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : fail(400, `Invalid ${name}`);
