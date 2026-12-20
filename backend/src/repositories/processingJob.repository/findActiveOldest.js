import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findActiveOldest(limit) {
  return plain(
    await ProcessingJob.find({ status: { $in: ACTIVE_JOB_STATUSES } })
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean(),
  );
}
