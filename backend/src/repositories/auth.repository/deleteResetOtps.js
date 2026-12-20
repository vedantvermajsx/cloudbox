import OTPRecord from '../../models/OTPRecord.js';

export function deleteResetOtps(email) {
  return OTPRecord.deleteMany({ email, purpose: 'reset' });
}
