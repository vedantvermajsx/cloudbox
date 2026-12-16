import UploadReservation from '../../models/UploadReservation.js';
import { drop } from './drop.js';

export async function deleteMany(userId, ids) {
    await UploadReservation.deleteMany({ _id: { $in: ids } });
    drop(userId);
  }
