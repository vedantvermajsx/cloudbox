import { ACTIVE_JOB_STATUSES } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropJobCache } from './shared.js';

export async function closeActive(id, setFields, unsetFields = []) {
  const update = {
    $set: setFields,
    ...(unsetFields.length && {
      $unset: Object.fromEntries(unsetFields.map((field) => [field, 1])),
    }),
  };
  const job = plain(
    await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } }, update).lean(),
  );
  if (job) dropJobCache(job.userId);
  return job;
}
