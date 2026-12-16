import UploadReservation from '../../models/UploadReservation.js';

export const revertToPending = (id) => UploadReservation.updateOne({ _id: id }, { state: 'pending' });
