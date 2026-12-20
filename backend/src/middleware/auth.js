import jwt from 'jsonwebtoken';
import { authRepository } from '../repositories/auth.repository.js';
import { env } from '../config/env.js';
import { fail } from '../errors/AppError.js';

export async function auth(request, response, next) {
  let claims;
  try {
    const token = request.headers.authorization?.replace('Bearer ', '');
    claims = jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  } catch {
    fail(401, 'Sign in to continue');
  }

  const isSessionValid = await authRepository.sessionBelongsTo(claims.sid, claims.sub);
  if (!isSessionValid) fail(401, 'Sign in to continue');

  request.userId = claims.sub;
  next();
}
