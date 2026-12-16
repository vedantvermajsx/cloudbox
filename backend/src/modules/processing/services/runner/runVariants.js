import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { supports, WORK_DIR, AUTO_IMAGE_VARIANTS } from '../../presets.js';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { extractVideoFrame } from '../../processors/video/video.processor.js';
import { generateImageVariants } from '../../processors/image/image.processor.js';
import { PermanentError } from '../../errors.js';

/** Generates automatic micro (64x64) and thumbnail (320px) variants for uploaded images and videos. */
export async function runVariants(assetId) {
  const source = await assetRepository.findReadyById(assetId);
  if (!source || !['image', 'video'].includes(source.category) || !supports(source.category, source.extension) || source.variants?.micro) return;

  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'variants-'));
  const input = join(dir, 'input');
  const isVideo = source.category === 'video';
  const outExt = isVideo ? 'jpg' : source.extension;
  const outMime = isVideo ? 'image/jpeg' : source.mimeType;
  const names = Object.keys(AUTO_IMAGE_VARIANTS);
  const outputs = Object.fromEntries(names.map(n => [n, join(dir, `${n}.${outExt}`)]));
  const keys = Object.fromEntries(names.map(n => [n, `users/${source.ownerId}/variants/${source._id}-${n}.${outExt}`]));
  const uploaded = [];
  try {
    await storage.downloadToFile(source.objectKey, input);
    const frameSource = isVideo ? join(dir, 'frame.jpg') : input;
    if (isVideo) await extractVideoFrame(input, frameSource, source.extension);
    await generateImageVariants(frameSource, outputs, { ext: outExt, sizes: AUTO_IMAGE_VARIANTS });
    for (const n of names) {
      await storage.uploadFromFile(keys[n], outputs[n], outMime);
      uploaded.push(keys[n]);
    }
    const stored = await assetRepository.setVariants(source.ownerId, source.id, keys);
    if (!stored) {
      await Promise.allSettled(uploaded.map(k => storage.deleteObject(k)));
    }
  } catch (e) {
    await Promise.allSettled(uploaded.map(k => storage.deleteObject(k)));
    if (e instanceof PermanentError) return; // e.g., animated image or unreadable bytes
    throw e;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
