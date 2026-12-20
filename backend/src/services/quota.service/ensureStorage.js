import { GLOBAL_STORAGE_BYTES, STORAGE_BYTES } from '../../constants/limits.js';
import { fail } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { uploadRepository } from '../../repositories/upload.repository.js';

export async function ensureStorage(userId, size, { excludeJobId } = {}) {
  const [userStored, userHeld, userJobHeld, globalStored, globalHeld, globalJobHeld] = await Promise.all([
    assetRepository.totalSize(userId),
    uploadRepository.heldBytes(userId),
    processingJobRepository.reservedBytes({ userId, excludeId: excludeJobId }),
    assetRepository.totalSize(),
    uploadRepository.heldBytes(),
    processingJobRepository.reservedBytes({ excludeId: excludeJobId }),
  ]);

  if (userStored + userHeld + userJobHeld + size > STORAGE_BYTES) {
    fail(413, 'Storage is full');
  }
  if (globalStored + globalHeld + globalJobHeld + size > GLOBAL_STORAGE_BYTES) {
    fail(413, 'Service storage limit reached. Try again later.');
  }
}
