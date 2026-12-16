import UploadReservation from '../../models/UploadReservation.js';
import { fromDoc } from '../../../../shared/repository/helpers.js';
import { drop } from './drop.js';

export async function createMany(userId, items) {
    const docs = (await UploadReservation.insertMany(items)).map(fromDoc);
    drop(userId);
    return docs;
  }
