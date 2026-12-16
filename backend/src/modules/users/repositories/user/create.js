import { fromDoc } from '../../../../shared/repository/helpers.js';
import User from '../../models/User.js';

/** Throws a duplicate-key error (see isDuplicate) when the email is taken. */
export const create = async ({ email, name, passwordHash }) => fromDoc(await User.create({ email, name, passwordHash }));
