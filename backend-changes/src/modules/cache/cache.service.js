/** In-memory cache with expiry and least-recently-used eviction. Lost on restart. */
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
}
/** Unverified sign-ups live only here; nothing reaches the database until the email is verified. */
export const pendingSignups = new Cache();

// Bumping a version makes older entries unreachable, including ones written by requests already in flight.
const reads = new Cache(1000), sessions = new Cache(), versions = new Map();
let sessionEpoch = 0;
export const invalidate = userId => versions.set(String(userId), (versions.get(String(userId)) || 0) + 1);
export const revokeCachedSessions = () => { sessionEpoch++; };
export async function cachedSession(sid, userId, lookup) {
  const key = `${sessionEpoch}:${sid}:${userId}`;
  if (sessions.get(key)) return true;
  const found = await lookup();
  if (found) sessions.set(key, true, 30_000);
  return found;
}
/** Caches the user's file list and usage. Any write by that user invalidates them. */
export function userCache(req, res, next) {
  const id = req.userId;
  if (req.method !== 'GET') {
    invalidate(id);
    res.on('close', () => invalidate(id));
    return next();
  }
  if (!['/api/assets', '/api/usage'].includes(req.baseUrl) || req.path !== '/') return next();
  const key = `${id}:${versions.get(String(id)) || 0}:${req.originalUrl}`, hit = reads.get(key);
  if (hit) return res.json(hit);
  const send = res.json.bind(res);
  res.json = body => {
    if (res.statusCode === 200) reads.set(key, body, 30_000);
    return send(body);
  };
  next();
}
