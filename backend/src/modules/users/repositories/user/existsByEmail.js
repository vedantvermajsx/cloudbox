import User from '../../models/User.js';

export const existsByEmail = async email => Boolean(await User.exists({ email }));
