import OTPRecord from '../../models/OTPRecord.js';

export const deleteResetOtps = email => OTPRecord.deleteMany({ email, purpose: 'reset' });
