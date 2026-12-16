import { Queue } from '../queue.service.js';
import { cache } from '../../media/services/media/cache.js';
import * as storage from '../../storage/adapters/filebase.adapter.js';

/**
 * Derived-media persistence queue (producer/consumer).
 *
 * The media engine only enqueues { key, objectKey, mime } after building a variant (producer); this worker uploads the
 * file from the disk cache to the bucket one at a time, with a pause between uploads, so persisting never competes with
 * serving or encoding. The queue is memory-only on purpose: a job lost in a restart just means the variant is rebuilt
 * and queued again the next time it is requested.
 */
const exists = key => storage.getObjectMetadata(key).then(() => true, e => (e?.name === 'NotFound' || e?.name === 'NoSuchKey' || e?.$metadata?.httpStatusCode === 404 ? false : Promise.reject(e)));
const queued = new Set(); // cache keys already waiting, so a burst of identical requests queues one upload

export const persistQueue = new Queue({
  name: 'persist-derived',
  concurrency: 1,
  minIntervalMs: 500,
  maxAttempts: 3,
  baseDelayMs: 5_000,
  maxDelayMs: 60_000,
  maxSize: 500,
  handler: async ({ key, objectKey, mime }) => {
    const entry = await cache.get(key);
    if (entry && !(await exists(objectKey))) { // already in the bucket (another instance, or queued before a restart): nothing to do. Otherwise, if it is gone from disk it was evicted before its turn and will be rebuilt and queued again when requested
      const release = cache.hold(key); // do not evict it mid-upload
      try { await storage.uploadFromFile(objectKey, entry.path, mime); } finally { release(); }
    }
    queued.delete(key);
  },
  onFailed: ({ key, objectKey }) => { queued.delete(key); console.error(`Persisting ${objectKey} failed`); },
});

/** Producer. Never throws: a full queue only means this variant is persisted on a later request. */
export function queuePersist(item) {
  if (queued.has(item.key)) return;
  queued.add(item.key);
  try { persistQueue.add(item); } catch (e) { queued.delete(item.key); console.error(e.message); }
}
