import { Queue } from '../queue.service.js';
import { assetRepository } from '../../assets/repositories/asset.repository.js';

/**
 * Variant URL index queue (producer/consumer).
 *
 * Once a variant file is in the bucket, this worker records it on the file document — the micro/thumb key, or a
 * quality entry — updating the existing object if it is already there. Memory-only: if a write is lost to a restart,
 * reconcileVariants() regenerates the files and the URLs are recorded again.
 */
export const indexQueue = new Queue({
  name: 'index-variant',
  concurrency: 1,
  maxAttempts: 3,
  baseDelayMs: 2_000,
  maxDelayMs: 30_000,
  maxSize: 500,
  handler: async ({ ownerId, assetId, kind, label, objectKey, size, mime }) => {
    if (kind === 'quality') await assetRepository.addQuality(ownerId, assetId, { label, key: objectKey, size, mime });
    else await assetRepository.setVariantKey(ownerId, assetId, kind, objectKey);
  },
  onFailed: ({ assetId, label }) => console.error(`Indexing variant ${label} for ${assetId} failed`),
});

/** Producer. Never throws: a full queue only means the URL is recorded on a later run. */
export function queueIndex(item) {
  try { indexQueue.add(item); } catch (e) { console.error(e.message); }
}
