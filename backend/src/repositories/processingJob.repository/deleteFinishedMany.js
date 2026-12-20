import { JOB_STATUS } from '../../constants/statuses.js';
import ProcessingJob from '../../models/ProcessingJob.js';
import { dropJobCache } from './shared.js';

const DELETABLE_JOB_STATUSES = [JOB_STATUS.DONE, JOB_STATUS.FAILED];

export async function deleteFinishedMany(userId, ids) {
  const filter = { _id: { $in: ids }, userId, status: { $in: DELETABLE_JOB_STATUSES } };
  const jobs = await ProcessingJob.find(filter).select('_id').lean();
  if (!jobs.length) return [];
  const foundIds = jobs.map((job) => job._id);
  await ProcessingJob.deleteMany({ ...filter, _id: { $in: foundIds } });
  dropJobCache(userId);
  return foundIds;
}
