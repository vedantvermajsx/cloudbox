import { fail } from '../../../../shared/errors/AppError.js';
import { owned } from '../../../assets/services/asset.service.js';
import { supports, PRESETS, variantLabel, MAX_ACTIVE_JOBS_PER_USER, estimateJobBytes, outputName } from '../../presets.js';
import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { reserve, settleJob } from '../../../quotas/services/quota.service.js';
import { queueProcessing } from '../../../queue/jobs/processAsset.job.js';
import { failJob } from '../runner.service.js';

export async function create(userId, { assetId, resolution }) {
  if (typeof assetId !== 'string') fail(400, 'Invalid file');
  const asset = await owned(userId, assetId);
  if (!['image', 'video'].includes(asset.category)) fail(415, 'Only images and videos can be converted');
  if (!supports(asset.category, asset.extension)) fail(415, `.${asset.extension} files cannot be converted`);
  if (!Number.isInteger(resolution) || !PRESETS[asset.category].includes(resolution)) fail(400, `Choose a size: ${PRESETS[asset.category].join(', ')}`);

  // asking twice for the same conversion returns the job already in flight
  const existing = await jobs.findActive({ userId, assetId: asset._id, resolution });
  if (existing) return view(existing);
  const label = variantLabel(asset.category, resolution);
  if (await assetRepository.existsVariant(asset._id, label)) {
    fail(409, `${label} already exists for this file`);
  }
  if (await jobs.countActive(userId) >= MAX_ACTIVE_JOBS_PER_USER) fail(429, 'Wait for your current conversions to finish');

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
