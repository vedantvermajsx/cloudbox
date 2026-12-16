import OTPRecord from '../../models/OTPRecord.js';

/** Retires the code itself and its cooldown. */
export const retireOtp = (email, purpose, hash) => OTPRecord.updateOne({ email, purpose, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });
