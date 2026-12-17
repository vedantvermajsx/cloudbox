import { Queue } from '../queue.service.js';
import * as storage from '../../storage/adapters/filebase.adapter.js';
import { rmdir, rm } from 'node:fs/promises';
import { dirname } from 'node:path';
import { queueIndex } from './indexVariant.job.js';

/**
 * Variant persistence queue (producer/consumer).
 *
 * The generator writes each output to a temp file and hands it here; this worker uploads one file at a time to the
 * bucket, then queues the URL write. The queue is memory-only on purpose: a job lost to a restart just means the
 * variant is regenerated and queued again next time.
 */
const queued = new Set(); // object keys already waiting, so a burst does not queue the same upload twice

/** Removes a stored output and the now-empty temp folder it shared with the other outputs of its run. */
async function cleanup(path) {
  await rm(path, { force: true }).catch(() => {});
  await rmdir(dirname(path)).catch(() => {});
}

export const uploadQueue = new Queue({
  name: 'upload-variant',
  concurrency: 1,
  minIntervalMs: 200, // pause between uploads so persisting never competes with serving
  maxAttempts: 3,
  baseDelayMs: 5_000,
  maxDelayMs: 60_000,
  maxSize: 500,
  handler: async item => {
    try {
      await storage.uploadFromFile(item.objectKey, item.path, item.mime);
      await cleanup(item.path);
      queueIndex(item.index);
    } finally {
      queued.delete(item.objectKey);
    }
  },
  onFailed: async item => {
    queued.delete(item.objectKey);
    await cleanup(item.path);
    console.error(`Uploading variant ${item.objectKey} failed`);
  },
});

/** Producer. Never throws: a full queue only means this variant is persisted on a later run. */
export function queueUpload(item) {
  if (queued.has(item.objectKey)) return;
  queued.add(item.objectKey);
  try { uploadQueue.add(item); } catch (e) { queued.delete(item.objectKey); console.error(e.message); }
}
