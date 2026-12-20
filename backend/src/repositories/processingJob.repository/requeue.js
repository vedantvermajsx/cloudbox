import ProcessingJob from '../../models/ProcessingJob.js';
import { dropJobCache } from './shared.js';

export async function requeue(userId, id, fields) {
  await ProcessingJob.updateOne({ _id: id }, fields);
  dropJobCache(userId);
}
