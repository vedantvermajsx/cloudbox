// Barrel: each function lives in its own file under ./auth/ . Import from here to keep existing paths working.
import { saveOtp } from './auth/saveOtp.js';
import { releaseOtpCooldown } from './auth/releaseOtpCooldown.js';
import { retireOtp } from './auth/retireOtp.js';
import { countOtpAttempt } from './auth/countOtpAttempt.js';
import { isOtpLocked } from './auth/isOtpLocked.js';
import { takeOtp } from './auth/takeOtp.js';
import { lockOtp } from './auth/lockOtp.js';
import { deleteResetOtps } from './auth/deleteResetOtps.js';
import { createSession } from './auth/createSession.js';
import { rotateSession } from './auth/rotateSession.js';
import { deleteSession } from './auth/deleteSession.js';
import { deleteUserSessions } from './auth/deleteUserSessions.js';
import { sessionBelongsTo } from './auth/sessionBelongsTo.js';

export const authRepository = {
  saveOtp,
  releaseOtpCooldown,
  retireOtp,
  countOtpAttempt,
  isOtpLocked,
  takeOtp,
  lockOtp,
  deleteResetOtps,
  createSession,
  rotateSession,
  deleteSession,
  deleteUserSessions,
  sessionBelongsTo,
};
