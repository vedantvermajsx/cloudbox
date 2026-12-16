import { plain } from '../../../../shared/repository/helpers.js';
import ProcessingJob from '../../models/ProcessingJob.js';

export const findOwned = async (userId, id) => plain(await ProcessingJob.findOne({ _id: id, userId }).lean());
