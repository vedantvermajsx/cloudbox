import { userRepository } from '../../repositories/user.repository.js';
import { selectedPresets, supports } from '../../utils/presets.js';
import { createOne } from './createOne.js';

export async function queueSettings(userId, asset) {
  if (!['image', 'video'].includes(asset.category) || !supports(asset.category, asset.extension)) return;

  const profile = await userRepository.findProfileById(userId);
  for (const size of selectedPresets(asset.category, profile?.settings)) {
    try {
      await createOne(userId, asset, size);
    } catch (error) {
      console.error(`Queuing ${size} for ${asset.id ?? asset._id} failed: ${error.message}`);
    }
  }
}
