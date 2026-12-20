import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { userView } from '../../services/user.service.js';
import * as storage from '../../storage/filebase.adapter.js';

export async function deleteAvatar(request, response) {
  const previous = await userRepository.findProfileById(request.userId);
  const updated = await userRepository.updateAvatar(request.userId, null);
  if (!updated) fail(401, 'Sign in to continue');
  if (previous?.avatar?.key) {
    await storage.deleteObject(previous.avatar.key).catch(() => {});
  }
  response.json(await userView(updated));
}
