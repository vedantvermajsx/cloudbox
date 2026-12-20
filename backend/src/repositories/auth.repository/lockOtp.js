import OTPRecord from '../../models/OTPRecord.js';

export function lockOtp(id, hash) {
  return OTPRecord.updateOne({ _id: id, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });
}
