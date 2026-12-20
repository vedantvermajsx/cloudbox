import { Router } from 'express';
import {
  checkOrigin,
  forgotPassword,
  getChallenge,
  login,
  logout,
  refresh,
  register,
  resendOtp,
  resetPassword,
  verifyOtp,
} from '../controllers/auth.controller.js';
import {
  authEmailLimit,
  authIpLimit,
  challengeLimit,
  loginEmailIpLimit,
  logoutLimit,
  otpSendLimit,
} from '../middleware/rateLimit.js';

const router = Router();

router.use(checkOrigin);
router.get('/challenge', challengeLimit, getChallenge);
router.post('/register', authIpLimit, authEmailLimit, otpSendLimit, register);
router.post('/verify-otp', authIpLimit, authEmailLimit, verifyOtp);
router.post('/resend-otp', authIpLimit, authEmailLimit, otpSendLimit, resendOtp);
router.post('/login', authIpLimit, loginEmailIpLimit, login);
router.post('/refresh', refresh);
router.post('/logout', logoutLimit, logout);
router.post('/forgot-password', authIpLimit, authEmailLimit, otpSendLimit, forgotPassword);
router.post('/reset-password', authIpLimit, authEmailLimit, resetPassword);

export default router;
