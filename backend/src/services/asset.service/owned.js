import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';

export async function owned(userId, id) {
  return (await assetRepository.findOwnedReady(userId, id)) || fail(404, 'File not found');
}
