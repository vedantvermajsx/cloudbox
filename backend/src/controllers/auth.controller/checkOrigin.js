import { env } from '../../config/env.js';
import { fail } from '../../errors/AppError.js';

export function checkOrigin(request, response, next) {
  if (request.headers.origin && request.headers.origin !== env.CLIENT_URL) {
    fail(403, 'Origin not allowed');
  }
  next();
}
