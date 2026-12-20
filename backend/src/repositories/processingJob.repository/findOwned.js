import ProcessingJob from '../../models/ProcessingJob.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findOwned(userId, id) {
  return plain(await ProcessingJob.findOne({ _id: id, userId }).lean());
}
