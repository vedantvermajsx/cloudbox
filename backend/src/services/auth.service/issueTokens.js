import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { userView } from '../user.service.js';
import { cookieOptions, WEEK_MS } from './config.js';

export async function issueTokens(response, user, sessionId, jti, remember) {
  const refreshToken = jwt.sign({ sid: sessionId, jti }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
  response.cookie('refresh', refreshToken, {
    ...cookieOptions,
    ...(remember && { maxAge: WEEK_MS }),
  });

  const accessToken = jwt.sign({ sub: user.id, sid: sessionId }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
  return {
    accessToken,
    user: await userView(user),
  };
}
