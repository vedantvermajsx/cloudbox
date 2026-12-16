import { uploadRepository } from '../../repositories/upload.repository.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { typeOf, extensionOf } from '../../../../shared/constants/fileTypes.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { settle } from '../../../quotas/services/quota.service.js';
import { supports } from '../../../processing/presets.js';
import { queueImageVariants } from '../../../queue/jobs/processAsset.job.js';
import { UPLOAD_CLEANUP_GRACE_MS as GRACE } from '../../../../shared/constants/limits.js';

export async function complete(userId, id) {
  // claiming the reservation makes completion happen only once
  const r = await uploadRepository.claim(userId, id);
  if (!r) fail(404, "Upload session not found or expired");
  const [category, mimeType, matches] = typeOf(r.name),
    assetId = assetRepository.newId();
  const objectKey = `users/${userId}/assets/${assetId}`;
  try {
    const meta = await storage.getObjectMetadata(r.key);
    if (meta.ContentLength !== r.size)
      fail(400, "Uploaded size does not match");
    // copy first: the upload URL can still overwrite the temporary key, never the final one
    await storage.copyObject(r.key, objectKey);
    if (
      (await storage.getObjectMetadata(objectKey)).ContentLength !== r.size ||
      !matches(await storage.readHead(objectKey))
    )
      fail(415, "File content does not match its extension");
    const ext = extensionOf(r.name);
    await assetRepository.create({
      _id: assetId,
      ownerId: userId,
      originalName: r.name,
      objectKey,
      mimeType,
      category,
      extension: ext,
      size: r.size,
      checksum: meta.ETag,
    });
    await settle(r, true);
    if ((category === "image" || category === "video") && supports(category, ext)) {
      try {
        queueImageVariants(assetId.toString());
      } catch (e) {
        console.error("Variant queue:", e.message);
      }
    }
  } catch (e) {
    // back to pending: the URL is still live, so sweep() releases the space after it expires
    await Promise.allSettled([
      uploadRepository.revertToPending(r.id),
      storage.deleteObject(objectKey),
    ]);
    throw e;
  } finally {
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
  }
  // outside the try: a failure here must not remove the saved file
  await uploadRepository.markDone(userId, r.id, new Date(r.expiresAt.getTime() + GRACE));
  return assetId;
}
