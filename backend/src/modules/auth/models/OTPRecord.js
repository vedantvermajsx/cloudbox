import { model, Schema } from 'mongoose';
// expiresAt is how long the code works; purgeAt is when the record is removed
const schema = new Schema({ email: String, purpose: String, hash: String, attempts: Number, sentAt: Date, expiresAt: Date, purgeAt: { type: Date, expires: 0 } });
schema.index({ email: 1, purpose: 1 }, { unique: true });
export default model('OTPRecord', schema);
