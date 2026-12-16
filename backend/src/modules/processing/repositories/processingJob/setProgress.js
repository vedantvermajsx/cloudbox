import ProcessingJob from '../../models/ProcessingJob.js';
import { drop } from './drop.js';

export async function setProgress(userId, id, progress) {
    await ProcessingJob.updateOne({ _id: id }, { progress });
    drop(userId);
  }
