import UploadReservation from '../../models/UploadReservation.js';
import { drop } from './drop.js';

export async function deleteById(userId, id) {
    await UploadReservation.deleteOne({ _id: id });
    drop(userId);
  }
