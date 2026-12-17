import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../../shared/constants/statuses.js';
import { drop } from './drop.js';

/** queued -> running and counts the attempt. Returns the job, or null if it is already finished. */
export async function start(id, fields) {
    const job = plain(await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } }, { ...fields, $inc: { attempts: 1 } }, { new: true }).lean());
    if (job) drop(job.userId);
    return job;
  }
