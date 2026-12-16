import { fromDoc } from '../../../../shared/repository/helpers.js';
import UploadReservation from '../../models/UploadReservation.js';
import { drop } from './drop.js';

export async function create(data) {
    const r = fromDoc(await UploadReservation.create(data));
    drop(r.userId);
    return r;
  }
