import { JOB_STATUS } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropJobCache } from './shared.js';

const DELETABLE_JOB_STATUSES = [JOB_STATUS.DONE, JOB_STATUS.FAILED];

export async function deleteFinished(userId, id) {
  const job = plain(
    await ProcessingJob.findOneAndDelete({
      _id: id,
      userId,
      status: { $in: DELETABLE_JOB_STATUSES },
    }).lean(),
  );
  if (job) dropJobCache(userId);
  return job;
}
