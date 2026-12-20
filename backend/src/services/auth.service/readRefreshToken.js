import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';

export function readRefreshToken(token) {
  try {
    return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}
