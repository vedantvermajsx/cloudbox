import { uploadRepository } from '../../repositories/upload.repository.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { typeOf, extensionOf } from '../../../../shared/constants/fileTypes.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { view } from '../../../assets/services/asset.service.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { settle } from '../../../quotas/services/quota.service.js';
import { supports } from '../../../transformationService/presets.js';
import { queueVariants } from '../../../queue/jobs/processAsset.job.js';
import { queueSettings } from '../../../transformationService/services/processing.service.js';
import { UPLOAD_CLEANUP_GRACE_MS as GRACE } from '../../../../shared/constants/limits.js';

export async function complete(userId, id) {
  // claiming the reservation makes completion happen only once
  const r = await uploadRepository.claim(userId, id);
  if (!r) fail(404, "Upload session not found or expired");
  const [category, mimeType, matches] = typeOf(r.name),
    assetId = assetRepository.newId();
  const objectKey = `users/${userId}/assets/${assetId}`;
  let asset;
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
    // SHA-256 of the stored bytes, streamed while reading the object. Stored for exact-duplicate
    // detection (per owner, hashes only). Safety/content analysis is NOT triggered here: the detector_rag
    // worker watches MongoDB for assets that still need it, so the API stays decoupled from the models.
    const contentHash = await storage.hashObject(objectKey);
    const ext = extensionOf(r.name);
    asset = await assetRepository.create({
      _id: assetId,
      ownerId: userId,
      originalName: r.name,
      objectKey,
      mimeType,
      category,
      extension: ext,
      size: r.size,
      checksum: meta.ETag,
      contentHash,
    });
    await settle(r, true);
    if ((category === "image" || category === "video") && supports(category, ext)) {
      try {
        queueVariants(assetId.toString());
      } catch (e) {
        console.error("Variant queue:", e.message);
      }
      // only micro/thumb are built eagerly; the sizes picked in Settings go to the conversion workers
      queueSettings(userId, { _id: assetId, category, extension: ext, size: r.size, originalName: r.name })
        .catch((e) => console.error("Preset jobs:", e.message));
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
  // hand back the saved file so the client can show it without waiting for the micro/thumbnail build
  // (no quality views: the conversions do not exist yet)
  return view(asset, true, false, false);
}
