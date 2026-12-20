import UploadReservation from '../../models/UploadReservation.js';
import { dropUploadCache } from './shared.js';

export async function markDone(userId, id, purgeAt) {
  await UploadReservation.updateOne({ _id: id }, { state: 'done', purgeAt });
  dropUploadCache(userId);
}
