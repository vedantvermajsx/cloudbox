import UploadReservation from '../../models/UploadReservation.js';
import { drop } from './drop.js';

export async function markDone(userId, id, purgeAt) {
    await UploadReservation.updateOne({ _id: id }, { state: 'done', purgeAt });
    drop(userId);
  }
