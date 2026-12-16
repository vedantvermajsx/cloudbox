import OTPRecord from '../../models/OTPRecord.js';

/** Removes only the code, and allows a new one straight away. */
export const lockOtp = (id, hash) => OTPRecord.updateOne({ _id: id, hash }, { $unset: { hash: 1 }, sentAt: new Date(0) });
