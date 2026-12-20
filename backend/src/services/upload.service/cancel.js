import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../storage/filebase.adapter.js';

export async function cancel(userId, id) {
  const reservation = await uploadRepository.findPending(userId, id);
  if (reservation) {
    await storage.deleteObject(reservation.key).catch((error) => console.error(error.message));
  }
}
