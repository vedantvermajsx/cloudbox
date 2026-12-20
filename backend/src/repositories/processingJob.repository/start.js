import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropJobCache } from './shared.js';

export async function start(id, fields) {
  const job = plain(
    await ProcessingJob.findOneAndUpdate(
      { _id: id, status: { $in: ACTIVE_JOB_STATUSES } },
      { ...fields, $inc: { attempts: 1 } },
      { new: true },
    ).lean(),
  );
  if (job) dropJobCache(job.userId);
  return job;
}
