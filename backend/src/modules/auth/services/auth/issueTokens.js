import jwt from 'jsonwebtoken';
import { env } from '../../../../config/env.js';
import { cookieOptions, WEEK } from './shared.js';

export function issueTokens(res, user, sid, jti, remember) {
  res.cookie('refresh', jwt.sign({ sid, jti }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' }), { ...cookieOptions, ...(remember && { maxAge: WEEK }) });
  return { accessToken: jwt.sign({ sub: user.id, sid }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' }), user: { name: user.name, email: user.email, settings: user.settings } };
}
