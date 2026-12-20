import ProcessingJob from '../../models/ProcessingJob.js';
import { dropJobCache } from './shared.js';

export async function setProgress(userId, id, progress) {
  await ProcessingJob.updateOne({ _id: id }, { progress });
  dropJobCache(userId);
}
