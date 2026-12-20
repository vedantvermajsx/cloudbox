import { fail } from '../../errors/AppError.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';

export async function get(userId, id) {
  const job = await processingJobRepository.findOwned(userId, id);
  return view(job || fail(404, 'Conversion not found'));
}
