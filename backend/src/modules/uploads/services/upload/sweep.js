import { uploadRepository } from '../../repositories/upload.repository.js';
import { UPLOAD_CLEANUP_GRACE_MS as GRACE } from '../../../../shared/constants/limits.js';
import { settle } from '../../../quotas/services/quota.service.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';

/** Releases abandoned reservations, removes reused uploads and retries unfinished deletions. */
export async function sweep() {
  const now = Date.now();
  // never completed, or interrupted by a crash half-way through completing
  let r;
  while (
    (r = await uploadRepository.claimAbandoned({
      pendingBefore: new Date(now),
      processingBefore: new Date(now - GRACE),
      purgeAt: new Date(now + GRACE),
    }))
  )
    await settle(r, false);
  for (const r of await uploadRepository.findPurgeable(200))
    await storage
      .deleteObject(r.key)
      .then(() => uploadRepository.deleteById(r.userId, r.id))
      .catch((e) => console.error(e.message));
  for (const a of await assetRepository.findDeleting(100)) {
    const keys = [
      a.objectKey,
      ...Object.values(a.variants || {}).filter(
        (k) => typeof k === "string" && k,
      ),
    ];
    await Promise.all([...keys.map((k) => storage.deleteObject(k)), storage.deleteByPrefix(`derived/${a._id}/`)])
      .then(() => assetRepository.deleteMany(a.ownerId, [a._id]))
      .catch((e) => console.error(e.message));
  }
}
