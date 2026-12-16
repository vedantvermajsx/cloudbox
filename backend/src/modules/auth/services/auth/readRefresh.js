import jwt from 'jsonwebtoken';
import { env } from '../../../../config/env.js';

export const readRefresh = token => { try { return jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }); } catch { return null; } };
