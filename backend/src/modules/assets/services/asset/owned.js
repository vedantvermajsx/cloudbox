import { assetRepository } from '../../repositories/asset.repository.js';
import { fail } from '../../../../shared/errors/AppError.js';

export const owned = async (userId, id) =>
  (await assetRepository.findOwnedReady(userId, id)) ||
  fail(404, "File not found");
