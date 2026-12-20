import OTPRecord from '../../models/OTPRecord.js';

export function retireOtp(email, purpose, hash) {
  return OTPRecord.updateOne({ email, purpose, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });
}
