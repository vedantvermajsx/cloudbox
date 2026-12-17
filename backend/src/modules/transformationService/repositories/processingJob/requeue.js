import ProcessingJob from '../../models/ProcessingJob.js';
import { drop } from './drop.js';

export async function requeue(userId, id, fields) {
    await ProcessingJob.updateOne({ _id: id }, fields);
    drop(userId);
  }
