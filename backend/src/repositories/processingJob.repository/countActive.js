import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';

export function countActive(userId) {
  return ProcessingJob.countDocuments({ userId, status: { $in: ACTIVE_JOB_STATUSES } });
}
