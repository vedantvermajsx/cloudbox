import { plain } from '../../../../shared/repository/helpers.js';
import UploadReservation from '../../models/UploadReservation.js';
import { drop } from './drop.js';

/**
   * Takes one abandoned reservation (never completed, or stuck mid-completion) and marks it done.
   * Returns it, or null when none are left. Call in a loop.
   */
export async function claimAbandoned({ pendingBefore, processingBefore, purgeAt }) {
    const update = { state: 'done', purgeAt };
    const r = plain(await UploadReservation.findOneAndUpdate({ state: 'pending', expiresAt: { $lt: pendingBefore } }, update).lean())
      || plain(await UploadReservation.findOneAndUpdate({ state: 'processing', expiresAt: { $lt: processingBefore } }, update).lean());
    if (r) drop(r.userId);
    return r;
  }
