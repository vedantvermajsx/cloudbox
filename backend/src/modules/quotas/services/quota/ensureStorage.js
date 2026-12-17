import { assetRepository } from '../../../assets/repositories/asset.repository.js';
import { uploadRepository } from '../../../uploads/repositories/upload.repository.js';
import { processingJobRepository } from '../../../transformationService/repositories/processingJob.repository.js';
import { STORAGE_BYTES, GLOBAL_STORAGE_BYTES } from '../../../../shared/constants/limits.js';
import { fail } from '../../../../shared/errors/AppError.js';

/** Total-storage checks only (per user and global). Used by uploads and by converted copies. */
export async function ensureStorage(userId, size, { excludeJobId } = {}) {
  const [userStored, userHeld, userJobHeld, globalStored, globalHeld, globalJobHeld] = await Promise.all([
    assetRepository.totalSize(userId),
    uploadRepository.heldBytes(userId),
    processingJobRepository.reservedBytes({ userId, excludeId: excludeJobId }),
    assetRepository.totalSize(),
    uploadRepository.heldBytes(),
    processingJobRepository.reservedBytes({ excludeId: excludeJobId }),
  ]);
  if (userStored + userHeld + userJobHeld + size > STORAGE_BYTES) fail(413, 'Storage is full');
  if (globalStored + globalHeld + globalJobHeld + size > GLOBAL_STORAGE_BYTES) fail(413, 'Service storage limit reached. Try again later.');
}
