import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { supports, WORK_DIR, AUTO_IMAGE_VARIANTS } from '../../presets.js';
import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { extractVideoFrame } from '../../processors/video/video.processor.js';
import { generateImageVariants } from '../../processors/image/image.processor.js';
import { PermanentError } from '../../errors.js';
import { queueUpload } from '../../../queue/jobs/uploadVariant.job.js';

const variantKey = (ownerId, assetId, name, ext) => `users/${ownerId}/variants/${assetId}-${name}.${ext}`;

/**
 * Builds the automatic micro (64x64) and thumb (320px) variants for an uploaded image or video — the only work
 * done eagerly. Every other size (the ones picked in Settings and the manual conversions) is produced on demand
 * by the conversion workers, so the list/grid thumbnails appear without waiting for the heavier sizes.
 *
 * Each output is handed to the upload queue (which stores it in the bucket) and then to the index queue (which
 * records the URL on the file document).
 */
export async function runVariants(assetId) {
  const source = await assetRepository.findReadyById(assetId);
  if (!source || !['image', 'video'].includes(source.category) || !supports(source.category, source.extension)) return;
  if (source.variants?.micro && source.variants?.thumb) return; // already recorded (e.g. a duplicate queue entry)

  const isVideo = source.category === 'video';
  const ext = isVideo ? 'jpg' : source.extension;
  const mime = isVideo ? 'image/jpeg' : source.mimeType;

  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'variants-'));
  const input = join(dir, 'input');
  try {
    await storage.downloadToFile(source.objectKey, input);

    // for a video the two sizes come from one extracted frame
    const frameSource = isVideo ? join(dir, 'frame.jpg') : input;
    if (isVideo) await extractVideoFrame(input, frameSource, source.extension);
    const paths = Object.fromEntries(Object.keys(AUTO_IMAGE_VARIANTS).map(n => [n, join(dir, `${n}.${ext}`)]));

    await generateImageVariants(frameSource, paths, { ext, sizes: AUTO_IMAGE_VARIANTS });

    // the download (and the extracted frame) are no longer needed; the queue removes each output once stored
    await rm(input, { force: true });
    if (isVideo) await rm(frameSource, { force: true });

    for (const n of Object.keys(AUTO_IMAGE_VARIANTS)) {
      const { size } = await stat(paths[n]);
      if (!size) throw new Error('Empty output');
      const objectKey = variantKey(source.ownerId, source.id, n, ext);
      queueUpload({ objectKey, path: paths[n], mime,
        index: { ownerId: source.ownerId, assetId: String(source._id), kind: n, label: n, objectKey, size, mime } });
    }
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    if (e instanceof PermanentError) return; // e.g. animated image or unreadable bytes
    throw e;
  }
}
