import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { sanitizeSettings } from '../../utils/presets.js';

export async function updateSettings(request, response) {
  const settings = sanitizeSettings(request.body);
  if (!Object.keys(settings).length) fail(400, 'Nothing to update');
  const user = await userRepository.updateSettings(request.userId, settings);
  if (!user) fail(401, 'Sign in to continue');
  response.json({ settings: user.settings });
}
