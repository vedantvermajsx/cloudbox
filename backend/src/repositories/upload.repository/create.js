import UploadReservation from '../../models/UploadReservation.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';
import { dropUploadCache } from './shared.js';

export async function create(data) {
  const reservation = fromDoc(await UploadReservation.create(data));
  dropUploadCache(reservation.userId);
  return reservation;
}
