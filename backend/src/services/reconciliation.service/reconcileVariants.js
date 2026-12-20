import { processQueue, queueVariants } from '../../queue/processAsset.job.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { supports } from '../../utils/presets.js';

export async function reconcileVariants() {
  for (const asset of await assetRepository.findMissingVariants()) {
    if (!supports(asset.category, asset.extension)) continue;
    const id = String(asset._id);
    try {
      queueVariants(id);
    } catch {
      await processQueue.onIdle();
      queueVariants(id);
    }
  }
}
