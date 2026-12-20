import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { MAX_ACTIVE_JOBS_PER_USER, PRESETS, supports, variantLabel } from '../../utils/presets.js';
import { owned } from '../asset.service.js';
import { createOne } from './createOne.js';
import { requestedResolutions } from './requestedResolutions.js';
import { view } from './view.js';

export async function create(userId, { assetId, resolution, resolutions }) {
  if (typeof assetId !== 'string') fail(400, 'Invalid file');

  const sizes = requestedResolutions(resolutions, resolution);
  if (!sizes.length) fail(400, 'Choose at least one size');

  const asset = await owned(userId, assetId);
  if (!['image', 'video'].includes(asset.category)) {
    fail(415, 'Only images and videos can be converted');
  }
  if (!supports(asset.category, asset.extension)) {
    fail(415, `.${asset.extension} files cannot be converted`);
  }

  for (const size of sizes) {
    if (!Number.isInteger(size) || !PRESETS[asset.category].includes(size)) {
      fail(400, `Choose a size: ${PRESETS[asset.category].join(', ')}`);
    }
  }

  const inFlight = [];
  const toCreate = [];

  for (const size of sizes) {
    const active = await processingJobRepository.findActive({ userId, assetId: asset._id, resolution: size });
    if (active) {
      inFlight.push(view(active));
    } else if (!(await assetRepository.existsVariant(asset._id, variantLabel(asset.category, size)))) {
      toCreate.push(size);
    }
  }

  if (!toCreate.length) {
    if (inFlight.length) return inFlight;
    fail(409, 'Those sizes already exist for this file');
  }

  const activeCount = await processingJobRepository.countActive(userId);
  if (activeCount + toCreate.length > MAX_ACTIVE_JOBS_PER_USER) {
    fail(429, 'Wait for your current conversions to finish');
  }

  const created = [];
  for (const size of toCreate) {
    created.push(await createOne(userId, asset, size));
  }
  return [...inFlight, ...created];
}
