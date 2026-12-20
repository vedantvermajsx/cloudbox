import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PermanentError } from '../../errors/PermanentError.js';
import { generateImageVariants } from '../../processors/image.processor.js';
import { extractVideoFrame } from '../../processors/video.processor.js';
import { queueUpload } from '../../queue/uploadVariant.job.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import * as storage from '../../storage/filebase.adapter.js';
import { AUTO_IMAGE_VARIANTS, supports, WORK_DIR } from '../../utils/presets.js';
import { variantKey } from './variantKey.js';

export async function runVariants(assetId) {
  const source = await assetRepository.findReadyById(assetId);
  if (!source || !['image', 'video'].includes(source.category) || !supports(source.category, source.extension)) {
    return;
  }
  if (source.variants?.micro && source.variants?.thumb) return;

  const isVideo = source.category === 'video';
  const ext = isVideo ? 'jpg' : source.extension;
  const mime = isVideo ? 'image/jpeg' : source.mimeType;

  await mkdir(WORK_DIR, { recursive: true });
  const tempDir = await mkdtemp(join(WORK_DIR, 'variants-'));
  const inputPath = join(tempDir, 'input');

  try {
    await storage.downloadToFile(source.objectKey, inputPath);

    const framePath = isVideo ? join(tempDir, 'frame.jpg') : inputPath;
    if (isVideo) await extractVideoFrame(inputPath, framePath, source.extension);

    const outputPaths = Object.fromEntries(
      Object.keys(AUTO_IMAGE_VARIANTS).map((name) => [name, join(tempDir, `${name}.${ext}`)]),
    );

    await generateImageVariants(framePath, outputPaths, { ext, sizes: AUTO_IMAGE_VARIANTS });

    await rm(inputPath, { force: true });
    if (isVideo) await rm(framePath, { force: true });

    for (const name of Object.keys(AUTO_IMAGE_VARIANTS)) {
      const { size } = await stat(outputPaths[name]);
      if (!size) throw new Error('Empty output');
      const objectKey = variantKey(source.ownerId, source.id, name, ext);
      queueUpload({
        objectKey,
        path: outputPaths[name],
        mime,
        index: {
          ownerId: source.ownerId,
          assetId: String(source._id),
          kind: name,
          label: name,
          objectKey,
          size,
          mime,
        },
      });
    }
  } catch (error) {
    await rm(tempDir, { recursive: true, force: true });
    if (error instanceof PermanentError) return;
    throw error;
  }
}
