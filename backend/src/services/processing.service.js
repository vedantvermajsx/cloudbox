import { estimateJobBytes, outputName, supports, PRESETS, variantLabel, MAX_ACTIVE_JOBS_PER_USER, selectedPresets } from '../utils/presets.js';
import { processingJobRepository as jobs } from '../repositories/processingJob.repository.js';
import { reserve, settleJob } from './quota.service.js';
import { queueProcessing } from '../queue/processAsset.job.js';
import { failJob } from './runner.service.js';
import { fail } from '../errors/AppError.js';
import { owned } from './asset.service.js';
import { assetRepository } from '../repositories/asset.repository.js';
import { userRepository } from '../repositories/user.repository.js';

export const view = j => ({ _id: j._id, assetId: j.assetId, outputAssetId: j.status === 'done' ? j.outputAssetId : undefined, category: j.category,
  resolution: j.resolution, outputName: j.outputName, status: j.status, progress: j.progress, error: j.error, createdAt: j.createdAt, finishedAt: j.finishedAt });

/** Reserves the quota, records the job with its child-asset id, and queues it. Returns the job view. */
async function createOne(userId, asset, resolution) {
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

/** The target sizes: an array `resolutions`, or a single legacy `resolution`. Duplicates are removed. */
const requested = (resolutions, resolution) => {
  const list = Array.isArray(resolutions) ? resolutions : resolution != null ? [resolution] : [];
  return [...new Set(list)];
};

/**
 * Queues one conversion job per requested size. Each job becomes its own child file (sourceId + variant) and
 * accounts for storage quota; a size already converted is skipped and a size already queued is returned as-is.
 */
export async function create(userId, { assetId, resolution, resolutions }) {
  if (typeof assetId !== 'string') fail(400, 'Invalid file');
  const sizes = requested(resolutions, resolution);
  if (!sizes.length) fail(400, 'Choose at least one size');
  const asset = await owned(userId, assetId);
  if (!['image', 'video'].includes(asset.category)) fail(415, 'Only images and videos can be converted');
  if (!supports(asset.category, asset.extension)) fail(415, `.${asset.extension} files cannot be converted`);
  for (const size of sizes)
    if (!Number.isInteger(size) || !PRESETS[asset.category].includes(size)) fail(400, `Choose a size: ${PRESETS[asset.category].join(', ')}`);

  // ask for the same size twice returns the job already in flight; skip sizes already converted
  const inFlight = [], toCreate = [];
  for (const size of sizes) {
    const active = await jobs.findActive({ userId, assetId: asset._id, resolution: size });
    if (active) inFlight.push(view(active));
    else if (!(await assetRepository.existsVariant(asset._id, variantLabel(asset.category, size)))) toCreate.push(size);
  }
  if (!toCreate.length) {
    if (inFlight.length) return inFlight;
    fail(409, 'Those sizes already exist for this file');
  }
  if (await jobs.countActive(userId) + toCreate.length > MAX_ACTIVE_JOBS_PER_USER) fail(429, 'Wait for your current conversions to finish');

  const created = [];
  for (const size of toCreate) created.push(await createOne(userId, asset, size));
  return [...inFlight, ...created];
}

export const list = async userId => (await jobs.listRecent(userId, 50)).map(view);

export async function get(userId, id) { return view(await jobs.findOwned(userId, id) || fail(404, 'Conversion not found')); }

/**
 * The eager variant pass (runVariants) builds only micro/thumb; every other size is produced by the conversion
 * workers. For a freshly uploaded file this queues one job per size the owner selected in Settings, so the sizes
 * still follow automatically — just in the background. A size that cannot be reserved (quota) is skipped, so a
 * full account never fails the upload itself.
 */
export async function queueSettings(userId, asset) {
  if (!['image', 'video'].includes(asset.category) || !supports(asset.category, asset.extension)) return;
  const profile = await userRepository.findProfileById(userId);
  for (const size of selectedPresets(asset.category, profile?.settings)) {
    try { await createOne(userId, asset, size); }
    catch (e) { console.error(`Queuing ${size} for ${asset.id ?? asset._id} failed: ${e.message}`); }
  }
}
