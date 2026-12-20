import OTPRecord from '../../models/OTPRecord.js';

export function saveOtp(email, purpose, fields, sentBefore) {
  return OTPRecord.updateOne({ email, purpose, sentAt: { $lt: sentBefore } }, fields, { upsert: true });
}
