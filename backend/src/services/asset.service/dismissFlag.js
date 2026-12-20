import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { owned } from './owned.js';
import { view } from './view.js';

export async function dismissFlag(userId, id) {
  await owned(userId, id);
  const updated =
    (await assetRepository.update(userId, id, {
      set: { 'ai.flagged': false, 'ai.flagDismissedAt': new Date() },
    })) || fail(404, 'File not found');
  return view(updated, true, true, true);
}
