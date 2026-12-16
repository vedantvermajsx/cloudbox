import { plain } from '../../../../shared/repository/helpers.js';
import UploadReservation from '../../models/UploadReservation.js';

/** pending -> processing, once. Returns the reservation, or null if someone else already claimed it. */
export const claim = async (userId, id) => plain(await UploadReservation.findOneAndUpdate({ _id: id, userId, state: 'pending' }, { state: 'processing' }).lean());
