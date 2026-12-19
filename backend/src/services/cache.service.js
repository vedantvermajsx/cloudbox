/**
 * In-memory cache with expiry and least-recently-used eviction. Lost on restart.
 * This is the plain key/value store; use `cache` (below) for anything read from the database.
 */
export class Cache {
  #items = new Map();
  constructor(max = 5000) { this.max = max; }
  set(key, value, ttlMs) {
    this.#items.delete(key);
    this.#items.set(key, { value, expires: Date.now() + ttlMs });
    if (this.#items.size > this.max) this.#items.delete(this.#items.keys().next().value);
  }
  get(key) {
    const item = this.#items.get(key);
    if (!item) return undefined;
    this.#items.delete(key);
    if (item.expires <= Date.now()) return undefined;
    this.#items.set(key, item);
    return item.value;
  }
  delete(key) { this.#items.delete(key); }
  clear() { this.#items.clear(); }
  get size() { return this.#items.size; }
}

/** Unverified sign-ups live only here; nothing reaches the database until the email is verified. */
export const pendingSignups = new Cache();

const deepFreeze = v => {
  if (v && typeof v === 'object' && !(v instanceof Date) && !Object.isFrozen(v)) {
    Object.freeze(v);
    for (const k of Object.keys(v)) deepFreeze(v[k]);
  }
  return v;
};

/**
 * Read-through cache for repositories.
 *
 *   cache.wrap(key, { ttl, tags }, loader)   returns the cached value or runs loader once and stores it
 *   cache.invalidate(...tags)                makes every entry carrying one of those tags unreachable
 *   cache.del(key)                           drops one entry
 *
 * Correctness rules:
 *  - Entries are stamped when the load STARTS. An invalidation that lands while a load is in flight
 *    therefore wins, and the late result is returned to its caller but never reused.
 *  - null/undefined results are never stored, so "not found" is always re-checked against the database.
 *  - Values are deep-frozen, so one caller cannot change what another caller will receive.
 *  - Concurrent identical misses share one database query.
 *
 * It is per process. With several API instances, invalidation would only reach the instance that
 * made the write, so replace the store with Redis (same interface) before scaling out.
 */
export class CacheService {
  #store; #inflight = new Map(); #invalidated = new Map(); #tick = 0; #floor = 0; #lastPrune = 0; #maxTtl = 0;
  constructor({ max = 2000, enabled = true, defaultTtlMs = 30_000 } = {}) {
    this.#store = new Cache(max);
    this.enabled = enabled;
    this.defaultTtlMs = defaultTtlMs;
    this.hits = 0; this.misses = 0;
  }
  #fresh(entry) {
    for (const tag of entry.tags) if ((this.#invalidated.get(tag)?.tick ?? 0) > entry.started) return false;
    return true;
  }
  get(key) {
    const entry = this.#store.get(key);
    if (!entry) return undefined;
    if (!this.#fresh(entry)) { this.#store.delete(key); return undefined; }
    return entry.value;
  }
  #put(key, value, { started, ttl, tags }) {
    if (!this.enabled || value == null || !(ttl > 0) || started < this.#floor) return;
    this.#maxTtl = Math.max(this.#maxTtl, ttl);
    const entry = { value: deepFreeze(value), started, tags };
    if (this.#fresh(entry)) this.#store.set(key, entry, ttl);
  }
  /** `ttl` and `tags` may be functions of the loaded value, for entries whose tags or expiry live in the data. */
  async wrap(key, { ttl = this.defaultTtlMs, tags = [] } = {}, loader) {
    if (!this.enabled) return loader();
    const hit = this.get(key);
    if (hit !== undefined) { this.hits++; return hit; }
    const running = this.#inflight.get(key);
    if (running) return running;
    this.misses++;
    const started = ++this.#tick;
    const promise = (async () => {
      const value = await loader();
      const resolve = x => (typeof x === 'function' ? x(value) : x);
      if (value != null) this.#put(key, value, { started, ttl: resolve(ttl), tags: resolve(tags) ?? [] });
      return value == null ? value : deepFreeze(value);
    })();
    this.#inflight.set(key, promise);
    const done = () => { if (this.#inflight.get(key) === promise) this.#inflight.delete(key); };
    promise.then(done, done);
    return promise;
  }
  set(key, value, { ttl = this.defaultTtlMs, tags = [] } = {}) { this.#put(key, value, { started: ++this.#tick, ttl, tags }); }
  del(key) { this.#store.delete(key); this.#inflight.delete(key); }
  invalidate(...tags) {
    const tick = ++this.#tick, at = Date.now();
    for (const tag of tags.flat()) if (tag) this.#invalidated.set(tag, { tick, at });
    this.#inflight.clear(); // a new reader must not join a load that began before this write
    if (this.#invalidated.size > 1000 && at - this.#lastPrune > 10_000) this.#prune(at);
  }
  // Records older than the longest TTL can no longer matter: every entry they could affect has expired.
  #prune(now) {
    this.#lastPrune = now;
    const cutoff = now - this.#maxTtl - 60_000;
    for (const [tag, rec] of this.#invalidated) if (rec.at < cutoff) { this.#floor = Math.max(this.#floor, rec.tick); this.#invalidated.delete(tag); }
  }
  clear() { this.#store.clear(); this.#inflight.clear(); this.#invalidated.clear(); this.#floor = this.#tick; }
  stats() { return { enabled: this.enabled, entries: this.#store.size, hits: this.hits, misses: this.misses, tags: this.#invalidated.size }; }
}

export const cache = new CacheService({ enabled: process.env.CACHE_DISABLED !== '1' });

/** One place for key and tag names, so a repository's reads and writes can never drift apart. */
export const tags = {
  userAssets: id => `assets:${id}`,
  userUploads: id => `uploads:${id}`,
  userJobs: id => `jobs:${id}`,
  userUsage: id => `usage:${id}`,
  userLinks: id => `links:${id}`,
  userSessions: id => `sessions:${id}`,
  userProfile: id => `user:${id}`,
};
