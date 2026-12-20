import { processingJobRepository } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';

export async function list(userId, { active = false } = {}) {
  const jobs = active
    ? await processingJobRepository.listActive(userId, 50)
    : await processingJobRepository.listRecent(userId, 50);
  return jobs.map(view);
}
