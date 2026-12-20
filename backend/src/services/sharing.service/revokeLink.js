import { fail } from '../../errors/AppError.js';
import { sharingRepository } from '../../repositories/sharing.repository.js';

export async function revokeLink(userId, id) {
  const removed = await sharingRepository.deleteOwned(userId, id);
  if (!removed) fail(404, 'Link not found');
}
