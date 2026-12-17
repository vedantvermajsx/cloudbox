import { Router } from 'express';
import argon2 from 'argon2';
import { userRepository } from '../repositories/user.repository.js';
import { setPassword, passwordOf } from '../../auth/services/auth.service.js';
import { passwordChangeLimit } from '../../gateway/middleware/rateLimit.js';
import { sanitizeSettings } from '../../transformationService/presets.js';
import { fail, str } from '../../../shared/errors/AppError.js';
const r = Router();
const rawPassword = (v, max = 128) => typeof v === 'string' && v.length <= max ? v : '';
r.patch('/me', async (req, res) => {
  const u = await userRepository.updateName(req.userId, str(req.body.name, 'name', 80));
  if (!u) fail(401, 'Sign in to continue');
  res.json({ name: u.name, email: u.email, settings: u.settings });
});
// PATCH /users/me/settings  { image: [640, 1280], video: [360] }  ->  the saved settings
r.patch('/me/settings', async (req, res) => {
  const settings = sanitizeSettings(req.body);
  if (!Object.keys(settings).length) fail(400, 'Nothing to update');
  const u = await userRepository.updateSettings(req.userId, settings);
  if (!u) fail(401, 'Sign in to continue');
  res.json({ settings: u.settings });
});
r.post('/me/password', passwordChangeLimit, async (req, res) => {
  const user = await userRepository.findByIdWithPassword(req.userId);
  if (!user) fail(401, 'Sign in to continue');
  // Compare the current password exactly as typed (str would trim it).
  if (!user.passwordHash || !await argon2.verify(user.passwordHash, rawPassword(req.body.currentPassword))) fail(400, 'Current password is incorrect');
  await setPassword(user, passwordOf(req.body.newPassword));
  res.json({});
});
export default r;
