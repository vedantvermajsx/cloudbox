import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';
import { drop } from './drop.js';

/** Finishes an unfinished job. Returns it as it was (with reservedBytes and day), or null if it was already finished. */
export async function closeActive(id, set, unset = []) {
    const ops = { $set: set, ...(unset.length && { $unset: Object.fromEntries(unset.map(k => [k, 1])) }) };
    const job = plain(await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } }, ops).lean());
    if (job) drop(job.userId);
    return job;
  }
