import { fail } from '../../errors/AppError.js';
import { queueProcessing } from '../../queue/processAsset.job.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { estimateJobBytes, outputName } from '../../utils/presets.js';
import { reserve, settleJob } from '../quota.service.js';
import { failJob } from '../runner.service.js';
import { view } from './view.js';

export async function createOne(userId, asset, resolution) {
  const reservedBytes = estimateJobBytes(asset.category, asset.size, resolution);
  const day = await reserve(userId, reservedBytes);
  let job;

  try {
    job = await processingJobRepository.create({
      userId,
      assetId: asset._id,
      category: asset.category,
      resolution,
      reservedBytes,
      day,
      outputName: outputName(asset.originalName, asset.category, resolution),
    });
  } catch (error) {
    await settleJob({ userId, day, reservedBytes }, 0).catch(() => {});
    throw error;
  }

  try {
    queueProcessing(job.id);
  } catch {
    await failJob(job.id, 'The server is busy');
    fail(503, 'The server is busy. Try again in a few minutes.');
  }

  return view(job);
}
