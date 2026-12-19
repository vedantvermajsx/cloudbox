const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const labelOf = (job) => job.key ?? (job.payload?.type ? `${job.payload.type}:${job.payload.id ?? ''}` : 'job');

/**
 * Minimal in-process queue for the AI worker. It is intentionally memory-only: every job is idempotent
 * and the periodic reconcile sweep re-queues anything a restart drops. Concurrency defaults to 1 so model
 * inference can never delay the API's own thumbnail/email queues (they live in a separate process).
 *
 * The queue lives in memory, so it is per-process: on a host running more than one instance, the
 * snapshot() behind GET /queue only ever describes the instance that happens to answer the request.
 */
export class AiQueue {
  #handler;
  #concurrency;
  #maxAttempts;
  #baseDelayMs;
  #maxDelayMs;
  #pending = [];
  #active = new Set();
  #waiting = new Set();
  #running = 0;
  #closed = false;
  #idle = [];
  #keys = new Set();

  constructor({ handler, concurrency = 1, maxAttempts = 3, baseDelayMs = 2_000, maxDelayMs = 30_000 } = {}) {
    if (typeof handler !== 'function') throw new TypeError('AiQueue needs a handler');
    this.#handler = handler;
    this.#concurrency = Math.max(1, concurrency);
    this.#maxAttempts = Math.max(1, maxAttempts);
    this.#baseDelayMs = Math.max(0, baseDelayMs);
    this.#maxDelayMs = Math.max(this.#baseDelayMs, maxDelayMs);
  }

  get size() {
    return this.#pending.length + this.#running;
  }

  /** A point-in-time view of the queue: what is running now, what is waiting, and what is backing off for a retry. */
  snapshot() {
    const view = (job) => ({ ...job.payload, attempts: job.attempts, ...(job.startedAt && { startedAt: new Date(job.startedAt).toISOString(), runningMs: Date.now() - job.startedAt }) });
    return {
      concurrency: this.#concurrency,
      running: [...this.#active].map(view),
      pending: this.#pending.map(view),
      retrying: [...this.#waiting].map(view),
    };
  }

  add(payload, key) {
    if (this.#closed) return this;
    // An optional key de-duplicates a payload while it is queued or running, so overlapping reconcile
    // sweeps cannot pile up the same job. It is released on success or once retries are exhausted.
    if (key !== undefined) {
      if (this.#keys.has(key)) return this;
      this.#keys.add(key);
    }
    this.#pending.push({ payload, key, attempts: 0, enqueuedAt: Date.now() });
    this.#pump();
    return this;
  }

  onIdle() {
    return new Promise((resolve) => {
      this.#idle.push(resolve);
      this.#settle();
    });
  }

  stop() {
    this.#closed = true;
    this.#pending.length = 0;
    this.#waiting.clear();
    this.#keys.clear();
    this.#settle();
  }

  #pump() {
    while (!this.#closed && this.#running < this.#concurrency && this.#pending.length) {
      const job = this.#pending.shift();
      job.startedAt = Date.now();
      this.#active.add(job);
      this.#running += 1;
      console.log(`[tag] start ${labelOf(job)} attempt=${job.attempts + 1} wait=${job.enqueuedAt ? job.startedAt - job.enqueuedAt : 0}ms left=${this.#pending.length}`);
      void this.#consume(job);
    }
    this.#settle();
  }

  async #consume(job) {
    try {
      job.attempts += 1;
      await this.#handler(job.payload, { attempt: job.attempts });
      console.log(`[tag] finish ${labelOf(job)} attempt=${job.attempts} run=${Date.now() - job.startedAt}ms`);
      this.#release(job);
    } catch (error) {
      if (!this.#closed && job.attempts < this.#maxAttempts) {
        const delay = Math.min(this.#maxDelayMs, this.#baseDelayMs * 2 ** (job.attempts - 1));
        console.warn(`[ai-queue] retry ${labelOf(job)} in ${delay}ms (attempt ${job.attempts}/${this.#maxAttempts}): ${error.message}`);
        job.startedAt = undefined;
        this.#waiting.add(job);
        setTimeout(() => {
          this.#waiting.delete(job);
          if (this.#closed) return;
          this.#pending.push(job);
          this.#pump();
        }, delay);
      } else {
        this.#release(job);
        console.error(`[ai-queue] job failed after ${job.attempts} attempt(s): ${error.message}`);
      }
    } finally {
      this.#active.delete(job);
      this.#running -= 1;
      this.#pump();
      this.#settle();
    }
  }

  #release(job) {
    if (job.key !== undefined) this.#keys.delete(job.key);
  }

  #settle() {
    if (this.#running || this.#pending.length) return;
    for (const resolve of this.#idle.splice(0)) resolve();
  }
}
