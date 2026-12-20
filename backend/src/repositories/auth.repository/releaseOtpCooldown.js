import OTPRecord from '../../models/OTPRecord.js';

export function releaseOtpCooldown(email, purpose, hash) {
  return OTPRecord.updateOne({ email, purpose, hash }, { sentAt: new Date(0) });
}
