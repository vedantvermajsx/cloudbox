import UploadReservation from '../../models/UploadReservation.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function findPending(userId, id) {
  return plain(await UploadReservation.findOne({ _id: id, userId, state: 'pending' }).lean());
}
