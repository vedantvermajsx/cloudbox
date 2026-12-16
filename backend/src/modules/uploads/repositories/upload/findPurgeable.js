import { plain } from '../../../../shared/repository/helpers.js';
import UploadReservation from '../../models/UploadReservation.js';

export const findPurgeable = async limit => plain(await UploadReservation.find({ state: 'done', purgeAt: { $lt: new Date() } }).limit(limit).lean());
