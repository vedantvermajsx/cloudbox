import { estimateJobBytes, outputName } from '../../presets.js';
import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';
import { reserve, settleJob } from '../../../quotas/services/quota.service.js';
import { queueProcessing } from '../../../queue/jobs/processAsset.job.js';
import { failJob } from '../runner.service.js';
import { fail } from '../../../../shared/errors/AppError.js';

/** Reserves the quota, records the job with its child-asset id, and queues it. Returns the job view. */
export async function createOne(userId, asset, resolution) {
  const reservedBytes = estimateJobBytes(asset.category, asset.size, resolution);
  const day = await reserve(userId, reservedBytes);
  let job;
  try {
    job = await jobs.create({ userId, assetId: asset._id, category: asset.category, resolution,
      reservedBytes, day, outputName: outputName(asset.originalName, asset.category, resolution) });
  } catch (e) {
    await settleJob({ userId, day, reservedBytes }, 0).catch(() => {});
    throw e;
  }
  try { queueProcessing(job.id); }
  catch { await failJob(job.id, 'The server is busy'); fail(503, 'The server is busy. Try again in a few minutes.'); }
  return view(job);
}
