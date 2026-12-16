import OTPRecord from '../../models/OTPRecord.js';
import { live } from './live.js';

export const isOtpLocked = async (email, purpose, maxTries) => Boolean(await OTPRecord.exists({ ...live(email, purpose), attempts: { $gte: maxTries } }));
