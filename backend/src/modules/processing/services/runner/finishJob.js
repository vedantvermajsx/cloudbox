import { done } from './done.js';
import { JOB_STATUS } from '../../../../shared/constants/statuses.js';

export const finishJob = (id, actualBytes = 0) => done(id, { status: JOB_STATUS.DONE, progress: 100 }, actualBytes, ['error']);
