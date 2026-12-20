import { AppError } from './AppError.js';

export function fail(status, message) {
  throw new AppError(status, message);
}
