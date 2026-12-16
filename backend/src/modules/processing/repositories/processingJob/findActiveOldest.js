import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';

/** Oldest unfinished jobs across all users. Startup recovery only. */
export const findActiveOldest = async limit => plain(await ProcessingJob.find({ status: { $in: ACTIVE_JOB_STATUSES } }).sort({ createdAt: 1 }).limit(limit).lean());
