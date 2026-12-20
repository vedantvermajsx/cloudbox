import UploadReservation from '../../models/UploadReservation.js';
import { dropUploadCache } from './shared.js';

export async function deleteById(userId, id) {
  await UploadReservation.deleteOne({ _id: id });
  dropUploadCache(userId);
}
