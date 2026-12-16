import OTPRecord from '../../models/OTPRecord.js';

export const releaseOtpCooldown = (email, purpose, hash) => OTPRecord.updateOne({ email, purpose, hash }, { sentAt: new Date(0) });
