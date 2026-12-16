import { processingJobRepository as jobs } from '../../repositories/processingJob.repository.js';
import { view } from './view.js';

export const list = async userId => (await jobs.listRecent(userId, 50)).map(view);
