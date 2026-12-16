import { AppError } from '../../../../shared/errors/AppError.js';

/** Raised when a lane's waiting line is full. Callers decide how to degrade. */
export class BusyError extends AppError { constructor() { super(503, 'The server is busy, try again in a few seconds'); } }

/**
 * Runs at most `concurrency` jobs at once and lets `maxQueue` more wait. Past that it refuses immediately,
 * so a flood of new transformation URLs cannot pile up unbounded work or memory.
 */
export class Lane {
  #running = 0; #waiting = [];
  constructor({ concurrency, maxQueue }) { this.concurrency = concurrency; this.maxQueue = maxQueue; }
  run(fn) {
    if (this.#running >= this.concurrency && this.#waiting.length >= this.maxQueue) return Promise.reject(new BusyError());
    return new Promise((resolve, reject) => {
      const start = () => { this.#running++; Promise.resolve().then(fn).then(resolve, reject).finally(() => { this.#running--; this.#waiting.shift()?.(); }); };
      this.#running < this.concurrency ? start() : this.#waiting.push(start);
    });
  }
  stats() { return { running: this.#running, waiting: this.#waiting.length }; }
}
