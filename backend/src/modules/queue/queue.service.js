const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Small in-process producer/consumer queue.
 *
 * Producers call add(). Consumers start on the first add (or explicitly with
 * start()) and process jobs with a configurable concurrency. Failed jobs are
 * retried with exponential backoff and jitter, then handed to an optional
 * onFailed hook. The queue only keeps jobs in memory: it is intentionally not
 * used for data that must survive a restart (OTP emails are cleared and can be
 * requested again).
 */
export class Queue {
  #name;
  #handler;
  #onFailed;
  #concurrency;
  #maxAttempts;
  #baseDelayMs;
  #maxDelayMs;
  #minIntervalMs;
  #maxSize;
  #pending = [];
  #timers = new Set();
  #idle = [];
  #running = 0;
  #started = false;
  #closed = false;
  #lastStart = 0;

  constructor({
    name,
    handler,
    concurrency = 1,
    maxAttempts = 3,
    baseDelayMs = 1_000,
    maxDelayMs = 60_000,
    minIntervalMs = 0,
    maxSize = 1_000,
    onFailed,
  }) {
    if (!name || typeof handler !== 'function') throw new TypeError('Queue needs a name and a handler');
    if (!Number.isInteger(concurrency) || concurrency < 1) throw new RangeError('concurrency must be at least 1');
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1) throw new RangeError('maxAttempts must be at least 1');
    if (!Number.isInteger(maxSize) || maxSize < 1) throw new RangeError('maxSize must be at least 1');
    this.#name = name;
    this.#handler = handler;
    this.#onFailed = onFailed;
    this.#concurrency = concurrency;
    this.#maxAttempts = maxAttempts;
    this.#baseDelayMs = Math.max(0, baseDelayMs);
    this.#maxDelayMs = Math.max(this.#baseDelayMs, maxDelayMs);
    this.#minIntervalMs = Math.max(0, minIntervalMs);
    this.#maxSize = maxSize;
  }

  get name() {
    return this.#name;
  }

  get stats() {
    return {
      name: this.#name,
      pending: this.#pending.length,
      running: this.#running,
      retryTimers: this.#timers.size,
      maxSize: this.#maxSize,
      started: this.#started,
      closed: this.#closed,
    };
  }

  /** Idempotent. Jobs added before start() are picked up as soon as it runs. */
  start() {
    if (this.#closed || this.#started) return this;
    this.#started = true;
    this.#pump();
    return this;
  }

  /** Producer side: enqueue a job and return immediately. */
  add(payload) {
    if (this.#closed) throw new Error(`Queue ${this.#name} is closed`);
    if (this.#pending.length + this.#running + this.#timers.size >= this.#maxSize) {
      throw new Error(`Queue ${this.#name} is full`);
    }
    this.#pending.push({ payload, attempts: 0 });
    this.start();
    this.#pump();
    return this;
  }

  /** Resolves when every job has finished and no retry is waiting. */
  onIdle() {
    return new Promise(resolve => {
      this.#idle.push(resolve);
      this.#settleIdle();
    });
  }

  /** Stop accepting jobs and drop queued/retry work (in-flight jobs finish). */
  stop() {
    if (this.#closed) return;
    this.#closed = true;
    this.#started = false;
    for (const timer of this.#timers) clearTimeout(timer);
    this.#timers.clear();
    this.#pending.length = 0;
    this.#settleIdle();
  }

  #pump() {
    while (!this.#closed && this.#running < this.#concurrency && this.#pending.length) {
      const job = this.#pending.shift();
      this.#running += 1;
      void this.#consume(job);
    }
    this.#settleIdle();
  }

  async #consume(job) {
    try {
      if (this.#minIntervalMs > 0) {
        const wait = this.#lastStart + this.#minIntervalMs - Date.now();
        if (wait > 0) await sleep(wait);
        this.#lastStart = Date.now();
      }
      job.attempts += 1;
      await this.#handler(job.payload, { attempt: job.attempts });
    } catch (error) {
      if (this.#closed) return;
      if (job.attempts >= this.#maxAttempts) {
        console.error(`[queue:${this.#name}] job failed after ${job.attempts} attempt(s): ${error.message}`);
        try {
          if (typeof job.payload?.onFailed === 'function') await job.payload.onFailed(error);
          await this.#onFailed?.(job.payload, error);
        } catch (hookError) {
          console.error(`[queue:${this.#name}] failure hook failed: ${hookError.message}`);
        }
        return;
      }
      const delay = Math.min(this.#maxDelayMs, this.#baseDelayMs * 2 ** (job.attempts - 1));
      const wait = delay + Math.floor(Math.random() * Math.min(250, delay || 1));
      console.error(`[queue:${this.#name}] attempt ${job.attempts} failed, retrying in ${wait}ms: ${error.message}`);
      const timer = setTimeout(() => {
        this.#timers.delete(timer);
        if (this.#closed) return;
        this.#pending.push(job);
        this.#pump();
      }, wait);
      this.#timers.add(timer);
    } finally {
      this.#running -= 1;
      this.#pump();
      this.#settleIdle();
    }
  }

  #settleIdle() {
    if (this.#running || this.#pending.length || this.#timers.size) return;
    for (const resolve of this.#idle.splice(0)) resolve();
  }
}
