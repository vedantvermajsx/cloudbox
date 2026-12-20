import OTPRecord from '../../models/OTPRecord.js';
import { liveOtpFilter } from './shared.js';

export async function isOtpLocked(email, purpose, maxTries) {
  return Boolean(await OTPRecord.exists({ ...liveOtpFilter(email, purpose), attempts: { $gte: maxTries } }));
}
