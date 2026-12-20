import { JOB_STATUS } from '../../constants/statuses.js';
import { closeJob } from './closeJob.js';

export function finishJob(id, actualBytes = 0) {
  return closeJob(id, { status: JOB_STATUS.DONE, progress: 100 }, actualBytes, ['error']);
}
