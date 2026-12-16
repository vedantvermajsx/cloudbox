import { plain } from '../../../../shared/repository/helpers.js';
import UploadReservation from '../../models/UploadReservation.js';

export const findPending = async (userId, id) => plain(await UploadReservation.findOne({ _id: id, userId, state: 'pending' }).lean());
