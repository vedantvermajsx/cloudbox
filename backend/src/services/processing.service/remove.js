import { isValidObjectId } from 'mongoose';
import { fail } from '../../errors/AppError.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';

export async function remove(userId, id) {
  if (!isValidObjectId(id)) fail(404, 'Conversion not found');

  const deleted = await processingJobRepository.deleteFinished(userId, id);
  if (deleted) return;

  const existing = await processingJobRepository.findOwned(userId, id);
  if (existing) fail(409, 'Only finished or failed jobs can be deleted');
  fail(404, 'Conversion not found');
}
