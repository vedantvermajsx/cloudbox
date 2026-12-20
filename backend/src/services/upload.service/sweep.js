import { UPLOAD_CLEANUP_GRACE_MS } from '../../constants/limits.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../storage/filebase.adapter.js';
import { purgeAsset } from '../purge.service.js';
import { settle } from '../quota.service.js';

export async function sweep() {
  const now = Date.now();
  let reservation;
  while (
    (reservation = await uploadRepository.claimAbandoned({
      pendingBefore: new Date(now),
      processingBefore: new Date(now - UPLOAD_CLEANUP_GRACE_MS),
      purgeAt: new Date(now + UPLOAD_CLEANUP_GRACE_MS),
    }))
  ) {
    await settle(reservation, false);
  }

  for (const item of await uploadRepository.findPurgeable(200)) {
    await storage
      .deleteObject(item.key)
      .then(() => uploadRepository.deleteById(item.userId, item.id))
      .catch((error) => console.error(error.message));
  }

  for (const asset of await assetRepository.findDeleting(100)) {
    await purgeAsset(asset).catch((error) => console.error(error.message));
  }
}
