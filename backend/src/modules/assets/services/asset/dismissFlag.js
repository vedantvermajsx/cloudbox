import { owned } from './owned.js';
import { fail } from '../../../../shared/errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { view } from './view.js';

/**
 * The owner appeals ("dismisses") a safety flag. The file is never auto-deleted: it stays owned and
 * visible. The dismissal is recorded on `ai.flagDismissedAt` so a later re-scan never flags it again.
 * Returns the updated file view.
 */
export async function dismissFlag(userId, id) {
  await owned(userId, id);
  const updated = await assetRepository.update(userId, id, {
    set: { 'ai.flagged': false, 'ai.flagDismissedAt': new Date() },
  }) || fail(404, "File not found");
  return view(updated, true, true, true);
}
