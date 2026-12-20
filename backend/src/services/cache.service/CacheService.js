import { Cache } from './Cache.js';
import { deepFreeze } from './deepFreeze.js';

export class CacheService {
  #store;
  #inflight = new Map();
  #invalidated = new Map();
  #tick = 0;
  #floor = 0;
  #lastPrune = 0;
  #maxTtl = 0;

  constructor({ max = 2000, enabled = true, defaultTtlMs = 30_000 } = {}) {
    this.#store = new Cache(max);
    this.enabled = enabled;
    this.defaultTtlMs = defaultTtlMs;
    this.hits = 0;
    this.misses = 0;
  }

  #isFresh(entry) {
    for (const tag of entry.tags) {
      if ((this.#invalidated.get(tag)?.tick ?? 0) > entry.started) return false;
    }
    return true;
  }

  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (!this.#isFresh(entry)) {
      this.#store.delete(key);
      return undefined;
    }
    return entry.value;
  }

  #put(key, value, { started, ttl, tags }) {
    if (!this.enabled || value == null || !(ttl > 0) || started < this.#floor) return;
    this.#maxTtl = Math.max(this.#maxTtl, ttl);
    const entry = { value: deepFreeze(value), started, tags };
    if (this.#isFresh(entry)) this.#store.set(key, entry, ttl);
  }

  async wrap(key, { ttl = this.defaultTtlMs, tags = [] } = {}, loader) {
    if (!this.enabled) return loader();
    const hit = this.get(key);
    if (hit !== undefined) {
      this.hits += 1;
      return hit;
    }

    const running = this.#inflight.get(key);
    if (running) return running;

    this.misses += 1;
    const started = ++this.#tick;
    const promise = (async () => {
      const value = await loader();
      const resolveOption = (option) => (typeof option === 'function' ? option(value) : option);
      if (value != null) {
        this.#put(key, value, { started, ttl: resolveOption(ttl), tags: resolveOption(tags) ?? [] });
      }
      return value == null ? value : deepFreeze(value);
    })();

    this.#inflight.set(key, promise);
    const cleanup = () => {
      if (this.#inflight.get(key) === promise) this.#inflight.delete(key);
    };
    promise.then(cleanup, cleanup);
    return promise;
  }

  set(key, value, { ttl = this.defaultTtlMs, tags = [] } = {}) {
    this.#put(key, value, { started: ++this.#tick, ttl, tags });
  }

  del(key) {
    this.#store.delete(key);
    this.#inflight.delete(key);
  }

  invalidate(...tags) {
    const tick = ++this.#tick;
    const now = Date.now();
    for (const tag of tags.flat()) {
      if (tag) this.#invalidated.set(tag, { tick, at: now });
    }
    this.#inflight.clear();
    if (this.#invalidated.size > 1000 && now - this.#lastPrune > 10_000) {
      this.#prune(now);
    }
  }

  #prune(now) {
    this.#lastPrune = now;
    const cutoff = now - this.#maxTtl - 60_000;
    for (const [tag, record] of this.#invalidated) {
      if (record.at < cutoff) {
        this.#floor = Math.max(this.#floor, record.tick);
        this.#invalidated.delete(tag);
      }
    }
  }

  clear() {
    this.#store.clear();
    this.#inflight.clear();
    this.#invalidated.clear();
    this.#floor = this.#tick;
  }

  stats() {
    return {
      enabled: this.enabled,
      entries: this.#store.size,
      hits: this.hits,
      misses: this.misses,
      tags: this.#invalidated.size,
    };
  }
}
