import { countOtpAttempt } from './auth.repository/countOtpAttempt.js';
import { createSession } from './auth.repository/createSession.js';
import { deleteResetOtps } from './auth.repository/deleteResetOtps.js';
import { deleteSession } from './auth.repository/deleteSession.js';
import { deleteUserSessions } from './auth.repository/deleteUserSessions.js';
import { isOtpLocked } from './auth.repository/isOtpLocked.js';
import { lockOtp } from './auth.repository/lockOtp.js';
import { releaseOtpCooldown } from './auth.repository/releaseOtpCooldown.js';
import { retireOtp } from './auth.repository/retireOtp.js';
import { rotateSession } from './auth.repository/rotateSession.js';
import { saveOtp } from './auth.repository/saveOtp.js';
import { sessionBelongsTo } from './auth.repository/sessionBelongsTo.js';
import { takeOtp } from './auth.repository/takeOtp.js';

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
