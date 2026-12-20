import OTPRecord from '../../models/OTPRecord.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { liveOtpFilter } from './shared.js';

export async function countOtpAttempt(email, purpose, maxTries) {
  return plain(
    await OTPRecord.findOneAndUpdate(
      { ...liveOtpFilter(email, purpose), hash: { $exists: true }, attempts: { $lt: maxTries } },
      { $inc: { attempts: 1 } },
      { new: true },
    ).lean(),
  );
}
