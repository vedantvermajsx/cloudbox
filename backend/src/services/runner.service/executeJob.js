import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { join } from "node:path";
import { typeOf } from "../../constants/fileTypes.js";
import { PermanentError } from "../../errors/PermanentError.js";
import { resizeImage } from "../../processors/image.processor.js";
import { transcodeVideo } from "../../processors/video.processor.js";
import { assetRepository } from "../../repositories/asset.repository.js";
import { processingJobRepository } from "../../repositories/processingJob.repository.js";
import * as storage from "../../storage/filebase.adapter.js";
import {
  MAX_OUTPUT_BYTES,
  outputExtension,
  variantLabel,
  WORK_DIR,
} from "../../utils/presets.js";
import { ensureStorage } from "../quota.service.js";
import { finishJob } from "./finishJob.js";
import { variantKey } from "./variantKey.js";

export async function executeJob(job) {
  const source = await assetRepository.findOwnedReady(job.userId, job.assetId);
  if (!source) throw new PermanentError("The original file no longer exists");

  const label = variantLabel(job.category, job.resolution);
  if (await assetRepository.existsVariant(source._id, label)) {
    await finishJob(job.id);
    return;
  }

  await mkdir(WORK_DIR, { recursive: true });
  const tempDir = await mkdtemp(join(WORK_DIR, "job-"));
  const outputExt = outputExtension(job.category, source.extension);
  const inputPath = join(tempDir, "input");
  const outputPath = join(tempDir, `output.${outputExt}`);
  const objectKey = variantKey(job.userId, source._id, label, outputExt);
  let uploaded = false;

  try {
    await storage.downloadToFile(source.objectKey, inputPath);

    if (job.category === "image") {
      const result = await resizeImage(inputPath, outputPath, {
        longestSide: job.resolution,
        ext: source.extension,
      });
      if (result?.reusedOriginal) {
        await assetRepository.addQuality(job.userId, source._id, {
          label,
          key: source.objectKey,
          size: 0,
          mime: source.mimeType,
        });
        await finishJob(job.id, 0);
        return;
      }
    } else {
      let lastReportedAt = 0;
      const onProgress = (percent) => {
        if (Date.now() - lastReportedAt < 3000) return;
        lastReportedAt = Date.now();
        processingJobRepository
          .setProgress(job.userId, job.id, percent)
          .catch(() => {});
      };
      await transcodeVideo(inputPath, outputPath, {
        ext: source.extension,
        target: job.resolution,
        maxBytes: Math.min(
          MAX_OUTPUT_BYTES,
          Math.max(source.size, 20 * 1024 ** 2),
        ),
        onProgress,
      });
    }

    const { size } = await stat(outputPath);
    if (!size) throw new Error("Empty output");
    await ensureStorage(job.userId, size, { excludeJobId: job.id });

    const [, mimeType] = typeOf(job.outputName);
    await storage.uploadFromFile(objectKey, outputPath, mimeType);
    uploaded = true;

    const metadata = await storage.getObjectMetadata(objectKey);
    if (metadata.ContentLength !== size)
      throw new Error("Stored size does not match");

    await assetRepository.addQuality(job.userId, source._id, {
      label,
      key: objectKey,
      size,
      mime: mimeType,
    });
    await finishJob(job.id, size);
  } catch (error) {
    if (uploaded && !(await assetRepository.existsVariant(source._id, label))) {
      await storage
        .deleteObject(objectKey)
        .catch((cleanupError) => console.error(cleanupError.message));
    }
    throw error;
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
}
