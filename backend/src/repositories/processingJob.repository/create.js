import ProcessingJob from '../../models/ProcessingJob.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';
import { dropJobCache } from './shared.js';

export async function create(data) {
  const job = fromDoc(await ProcessingJob.create(data));
  dropJobCache(job.userId);
  return job;
}
