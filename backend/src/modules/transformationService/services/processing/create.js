import { fail } from '../../../../shared/errors/AppError.js';
import { owned } from '../../../assets/services/asset.service.js';
import { supports, PRESETS, variantLabel, MAX_ACTIVE_JOBS_PER_USER } from '../../presets.js';
import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';
import { createOne } from './createOne.js';
import { assetRepository } from '../../../assets/repositories/asset.repository.js';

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
