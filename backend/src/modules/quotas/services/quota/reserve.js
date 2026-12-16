import { ensureStorage } from './ensureStorage.js';
import { today } from './today.js';
import { quotaRepository } from '../../repositories/quota.repository.js';
import { DAILY_BYTES } from '../../../../shared/constants/limits.js';
import { fail } from '../../../../shared/errors/AppError.js';

export async function reserve(userId, size) {
  await ensureStorage(userId, size);
  const day = today();
  if (!await quotaRepository.reserveWithin(userId, day, size, DAILY_BYTES)) fail(413, 'Daily upload limit of 100 MB reached');
  return day;
}
