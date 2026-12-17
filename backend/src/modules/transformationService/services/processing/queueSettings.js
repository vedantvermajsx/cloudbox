import { userRepository } from '../../../users/repositories/user.repository.js';
import { supports, selectedPresets } from '../../presets.js';
import { createOne } from './createOne.js';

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
