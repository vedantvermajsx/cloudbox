import UploadReservation from '../../models/UploadReservation.js';
import { plain } from '../../utils/repositoryHelpers.js';

export async function claim(userId, id) {
  return plain(
    await UploadReservation.findOneAndUpdate(
      { _id: id, userId, state: 'pending' },
      { state: 'processing' },
    ).lean(),
  );
}
