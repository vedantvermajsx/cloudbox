import UploadReservation from '../../models/UploadReservation.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropUploadCache } from './shared.js';

export async function claimAbandoned({ pendingBefore, processingBefore, purgeAt }) {
  const update = { state: 'done', purgeAt };
  const reservation =
    plain(await UploadReservation.findOneAndUpdate({ state: 'pending', expiresAt: { $lt: pendingBefore } }, update).lean()) ||
    plain(await UploadReservation.findOneAndUpdate({ state: 'processing', expiresAt: { $lt: processingBefore } }, update).lean());

  if (reservation) dropUploadCache(reservation.userId);
  return reservation;
}
