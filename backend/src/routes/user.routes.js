import express, { Router } from 'express';
import {
  changePassword,
  deleteAvatar,
  updateProfile,
  updateSettings,
  uploadAvatar,
} from '../controllers/user.controller.js';
import { passwordChangeLimit } from '../middleware/rateLimit.js';

const router = Router();
const avatarRaw = express.raw({ type: 'image/*', limit: '5mb' });

router.patch('/me', updateProfile);
router.patch('/me/settings', updateSettings);
router.put('/me/avatar', avatarRaw, uploadAvatar);
router.delete('/me/avatar', deleteAvatar);
router.post('/me/password', passwordChangeLimit, changePassword);

export default router;
