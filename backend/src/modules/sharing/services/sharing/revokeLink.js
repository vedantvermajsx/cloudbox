import { sharingRepository } from '../../repositories/sharing.repository.js';
import { fail } from '../../../../shared/errors/AppError.js';

export async function revokeLink(userId, id) {
  if (!await sharingRepository.deleteOwned(userId, id)) fail(404, 'Link not found');
}
