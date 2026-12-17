import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';

export const findActive = async ({ userId, assetId, resolution }) =>
    plain(await ProcessingJob.findOne({ userId, assetId, resolution, status: { $in: ACTIVE_JOB_STATUSES } }).lean());
