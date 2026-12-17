import { fromDoc, newObjectId } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { drop } from './drop.js';

/** Creates the job with its output id fixed up front, so a retry never produces a second copy. */
export async function create(data) {
    const job = fromDoc(await ProcessingJob.create({ ...data, outputAssetId: data.outputAssetId ?? newObjectId() }));
    drop(job.userId);
    return job;
  }
