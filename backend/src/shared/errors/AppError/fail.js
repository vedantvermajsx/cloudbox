import { AppError } from './AppError.js';

export const fail = (status, message) => { throw new AppError(status, message); };
