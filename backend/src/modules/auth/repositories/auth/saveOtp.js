import OTPRecord from '../../models/OTPRecord.js';

/** Creates or replaces the code. Throws a duplicate-key error while a code sent after `sentBefore` still exists. */
export const saveOtp = (email, purpose, fields, sentBefore) =>
    OTPRecord.updateOne({ email, purpose, sentAt: { $lt: sentBefore } }, fields, { upsert: true });
