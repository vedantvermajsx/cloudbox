import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findActive({ userId, assetId, resolution }) {
  return plain(
    await ProcessingJob.findOne({
      userId,
      assetId,
      resolution,
      status: { $in: ACTIVE_JOB_STATUSES },
    }).lean(),
  );
}
