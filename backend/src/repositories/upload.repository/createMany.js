import UploadReservation from '../../models/UploadReservation.js';
import { fromDoc } from '../../utils/repositoryHelpers.js';
import { dropUploadCache } from './shared.js';

export async function createMany(userId, items) {
  const reservations = (await UploadReservation.insertMany(items)).map(fromDoc);
  dropUploadCache(userId);
  return reservations;
}
