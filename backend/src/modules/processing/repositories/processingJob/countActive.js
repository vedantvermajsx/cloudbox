import ProcessingJob from '../../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';

export const countActive = userId => ProcessingJob.countDocuments({ userId, status: { $in: ACTIVE_JOB_STATUSES } });
