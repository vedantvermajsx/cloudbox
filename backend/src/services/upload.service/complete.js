import { extensionOf, typeOf } from '../../constants/fileTypes.js';
import { UPLOAD_CLEANUP_GRACE_MS } from '../../constants/limits.js';
import { fail } from '../../errors/AppError.js';
import { queueVariants } from '../../queue/processAsset.job.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../storage/filebase.adapter.js';
import { supports } from '../../utils/presets.js';
import { report, step } from '../../utils/timing.js';
import { view } from '../asset.service.js';
import { queueSettings } from '../processing.service.js';
import { settle } from '../quota.service.js';
import { hashLater } from './hashLater.js';

export async function complete(userId, id) {
  const startedAt = performance.now();
  const timings = [];

  const reservation = await step('claim', () => uploadRepository.claim(userId, id), timings);
  if (!reservation) fail(404, 'Upload session not found or expired');

  const [category, mimeType, matchesMagicBytes] = typeOf(reservation.name);
  const assetId = assetRepository.newId();
  const objectKey = `users/${userId}/assets/${assetId}`;
  let asset;

  try {
    const copied = await step('copy', () => storage.copyObject(reservation.key, objectKey), timings);
    const { head, size } = await step('inspect', () => storage.inspectObject(objectKey), timings);
    if (size !== reservation.size) fail(400, 'Uploaded size does not match');
    if (!matchesMagicBytes(head)) fail(415, 'File content does not match its extension');

    const extension = extensionOf(reservation.name);
    asset = await step(
      'create',
      () =>
        assetRepository.create({
          _id: assetId,
          ownerId: userId,
          originalName: reservation.name,
          objectKey,
          mimeType,
          category,
          extension,
          size: reservation.size,
          checksum: copied?.CopyObjectResult?.ETag,
        }),
      timings,
    );

    await step('settle', () => settle(reservation, true), timings);
    hashLater(userId, assetId, objectKey);

    if ((category === 'image' || category === 'video') && supports(category, extension)) {
      try {
        queueVariants(assetId.toString());
      } catch (error) {
        console.error('Variant queue:', error.message);
      }
      queueSettings(userId, {
        _id: assetId,
        category,
        extension,
        size: reservation.size,
        originalName: reservation.name,
      }).catch((error) => console.error('Preset jobs:', error.message));
    }
  } catch (error) {
    await Promise.allSettled([
      uploadRepository.revertToPending(reservation.id),
      storage.deleteObject(objectKey),
    ]);
    storage.deleteObject(reservation.key).catch((cleanupError) => console.error(cleanupError.message));
    throw error;
  }

  storage.deleteObject(reservation.key).catch((cleanupError) => console.error(cleanupError.message));
  await step(
    'markDone',
    () => uploadRepository.markDone(userId, reservation.id, new Date(reservation.expiresAt.getTime() + UPLOAD_CLEANUP_GRACE_MS)),
    timings,
  );

  report('complete', timings, startedAt);
  return view(asset, true, false, false);
}
