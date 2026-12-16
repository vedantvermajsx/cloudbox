import { AppError } from '../../../../shared/errors/AppError.js';

/** Counts expensive work (cache misses) per client in a fixed window. Cache hits never touch it. */
export class Budget {
  #seen = new Map();
  constructor({ limit, windowMs }) { this.limit = limit; this.windowMs = windowMs; }
  take(id = 'unknown') {
    const now = Date.now();
    let e = this.#seen.get(id);
    if (!e || e.reset <= now) {
      e = { count: 0, reset: now + this.windowMs };
      this.#seen.set(id, e);
      if (this.#seen.size > 10_000) for (const [k, v] of this.#seen) if (v.reset <= now) this.#seen.delete(k);
    }
    if (++e.count > this.limit) throw new AppError(429, 'Too many new image or video variants requested. Already-built ones are not affected; try again in a few minutes.');
  }
}
