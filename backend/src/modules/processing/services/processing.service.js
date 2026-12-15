import { Types } from 'mongoose';
import ProcessingJob from '../models/ProcessingJob.js';
import Asset from '../../assets/models/Asset.js';
import { owned } from '../../assets/services/asset.service.js';
import { queueProcessing } from '../../queue/jobs/processAsset.job.js';
import { failJob } from './runner.service.js';
import { reserve, settleJob } from '../../quotas/services/quota.service.js';
import { ACTIVE_JOB_STATUSES } from '../../../shared/constants/statuses.js';
import { fail } from '../../../shared/errors/AppError.js';
import { MAX_ACTIVE_JOBS_PER_USER, PRESETS, estimateJobBytes, outputName, supports, variantLabel } from '../presets.js';

export const view = j => ({ _id: j._id, assetId: j.assetId, outputAssetId: j.status === 'done' ? j.outputAssetId : undefined, category: j.category,
  resolution: j.resolution, outputName: j.outputName, status: j.status, progress: j.progress, error: j.error, createdAt: j.createdAt, finishedAt: j.finishedAt });

export async function create(userId, { assetId, resolution }) {
  if (typeof assetId !== 'string') fail(400, 'Invalid file');
  const asset = await owned(userId, assetId);
  if (!['image', 'video'].includes(asset.category)) fail(415, 'Only images and videos can be converted');
  if (!supports(asset.category, asset.extension)) fail(415, `.${asset.extension} files cannot be converted`);
  if (!Number.isInteger(resolution) || !PRESETS[asset.category].includes(resolution)) fail(400, `Choose a size: ${PRESETS[asset.category].join(', ')}`);

  // asking twice for the same conversion returns the job already in flight
  const existing = await ProcessingJob.findOne({ userId, assetId: asset._id, resolution, status: { $in: ACTIVE_JOB_STATUSES } });
  if (existing) return view(existing);
  const label = variantLabel(asset.category, resolution);
  if (await Asset.exists({ sourceId: String(asset._id), variant: label, status: 'ready' })) {
    fail(409, `${label} already exists for this file`);
  }
  if (await ProcessingJob.countDocuments({ userId, status: { $in: ACTIVE_JOB_STATUSES } }) >= MAX_ACTIVE_JOBS_PER_USER) fail(429, 'Wait for your current conversions to finish');

  const reservedBytes = estimateJobBytes(asset.category, asset.size, resolution);
  const day = await reserve(userId, reservedBytes);
  let job;
  try {
    job = await ProcessingJob.create({ userId, assetId: asset._id, outputAssetId: new Types.ObjectId(), category: asset.category, resolution,
      reservedBytes, day, outputName: outputName(asset.originalName, asset.category, resolution) });
  } catch (e) {
    await settleJob({ userId, day, reservedBytes }, 0).catch(() => {});
    throw e;
  }
  try { queueProcessing(job.id); }
  catch { await failJob(job.id, 'The server is busy'); fail(503, 'The server is busy. Try again in a few minutes.'); }
  return view(job);
}

export const list = async userId => (await ProcessingJob.find({ userId }).sort({ createdAt: -1 }).limit(50)).map(view);
export async function get(userId, id) { return view(await ProcessingJob.findOne({ _id: id, userId }) || fail(404, 'Conversion not found')); }
