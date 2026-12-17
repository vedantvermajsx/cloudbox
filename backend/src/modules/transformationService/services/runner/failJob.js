import { done } from './done.js';
import { JOB_STATUS } from '../../../../shared/constants/statuses.js';

export const failJob = (id, error) => done(id, { status: JOB_STATUS.FAILED, error }, 0);
