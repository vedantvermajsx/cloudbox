import OTPRecord from '../../models/OTPRecord.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { liveOtpFilter } from './shared.js';

export async function takeOtp(email, purpose, hash) {
  return plain(await OTPRecord.findOneAndDelete({ ...liveOtpFilter(email, purpose), hash }).lean());
}
