import { Router } from 'express';
import argon2 from 'argon2';
import User from '../models/User.js';
import { setPassword, passwordOf } from '../../auth/services/auth.service.js';
import { passwordChangeLimit } from '../../gateway/middleware/rateLimit.js';
import { fail, str } from '../../../shared/errors/AppError.js';
const r = Router();
const rawPassword = (v, max = 128) => typeof v === 'string' && v.length <= max ? v : '';
r.patch('/me', async (req, res) => {
  const u = await User.findByIdAndUpdate(req.userId, { name: str(req.body.name, 'name', 80) }, { new: true });
  if (!u) fail(401, 'Sign in to continue');
  res.json({ name: u.name, email: u.email });
});
r.post('/me/password', passwordChangeLimit, async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) fail(401, 'Sign in to continue');
  // Compare the current password exactly as typed (str would trim it).
  if (!user.passwordHash || !await argon2.verify(user.passwordHash, rawPassword(req.body.currentPassword))) fail(400, 'Current password is incorrect');
  await setPassword(user, passwordOf(req.body.newPassword));
  res.json({});
});
export default r;
