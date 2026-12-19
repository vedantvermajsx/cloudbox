import { config } from '../config/env.js';
import { aiQueue, enqueue } from '../queue/jobs.js';
import { aiIndexRepository } from '../repositories/aiIndex.repository.js';
import { assetRepository } from '../repositories/asset.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import { clock } from '../utils/clock.js';

let inFlight = false;

/**
 * One pass over MongoDB: queue every asset that still needs a safety scan or a content analysis, and
 * every owner who switched AI access off but still has analysis data. The database is the durable
 * backlog — a pass that overlaps or fails is harmless, because a later one picks the same work up.
 * Returns how many jobs it queued, so the caller can go straight to a cooldown when there was nothing.
 */
export async function sweep() {
  if (inFlight) return;
  inFlight = true;
  const t = clock();
  let queued = 0;
  try {
    if (config.nsfw.enabled) {
      for (const { _id } of await assetRepository.findNeedingSafetyScan(config.reconcile.batchSize)) { enqueue('scanSafety', String(_id)); queued += 1; }
    }
    const owners = await userRepository.findAiEnabledOwners();
    const ownerIds = owners.map((o) => String(o._id));
    if (ownerIds.length) {
      const assets = await assetRepository.findNeedingAnalysis(ownerIds, config.reconcile.batchSize);
      for (const { _id } of assets) { enqueue('analyzeAsset', String(_id)); queued += 1; }
    }
    const indexed = await aiIndexRepository.listOwners();
    for (const { _id } of await userRepository.findAiDisabledOwners(indexed, config.reconcile.batchSize)) { enqueue('clearAiData', String(_id)); queued += 1; }
  } catch (error) {
    console.error(`[worker] reconcile failed: ${error.message}`);
  } finally {
    inFlight = false;
    console.log(`[timing] sweep queued=${queued} backlog=${aiQueue.size} elapsed=${t.elapsed()}ms`);
  }
  return queued;
}
