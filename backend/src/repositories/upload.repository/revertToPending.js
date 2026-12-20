import UploadReservation from '../../models/UploadReservation.js';

export function revertToPending(id) {
  return UploadReservation.updateOne({ _id: id }, { state: 'pending' });
}
