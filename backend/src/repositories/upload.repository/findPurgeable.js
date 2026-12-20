import UploadReservation from '../../models/UploadReservation.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findPurgeable(limit) {
  return plain(await UploadReservation.find({ state: 'done', purgeAt: { $lt: new Date() } }).limit(limit).lean());
}
