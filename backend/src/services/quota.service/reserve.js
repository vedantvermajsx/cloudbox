import { DAILY_BYTES } from '../../constants/limits.js';
import { fail } from '../../errors/AppError.js';
import { quotaRepository } from '../../repositories/quota.repository.js';
import { ensureStorage } from './ensureStorage.js';
import { today } from './today.js';

export async function reserve(userId, size) {
  await ensureStorage(userId, size);
  const day = today();
  const reserved = await quotaRepository.reserveWithin(userId, day, size, DAILY_BYTES);
  if (!reserved) fail(413, 'Daily upload limit of 100 MB reached');
  return day;
}
