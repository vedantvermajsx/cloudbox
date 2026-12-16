import { fail } from '../../../../shared/errors/AppError.js';

export const passwordOf = v => typeof v === 'string' && v.length >= 8 && v.length <= 128 ? v : fail(400, 'Password needs 8 to 128 characters');
