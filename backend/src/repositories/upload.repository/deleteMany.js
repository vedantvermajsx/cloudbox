import UploadReservation from '../../models/UploadReservation.js';
import { dropUploadCache } from './shared.js';

export async function deleteMany(userId, ids) {
  await UploadReservation.deleteMany({ _id: { $in: ids } });
  dropUploadCache(userId);
}
