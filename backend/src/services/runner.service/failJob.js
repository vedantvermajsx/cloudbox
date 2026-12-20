import { JOB_STATUS } from '../../constants/statuses.js';
import { closeJob } from './closeJob.js';

export function failJob(id, error) {
  return closeJob(id, { status: JOB_STATUS.FAILED, error }, 0);
}
