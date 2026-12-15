import { model, Schema } from 'mongoose';
// No TTL index: the sweeper must release the quota before a reservation is removed.
export default model('UploadReservation', new Schema({ userId: String, key: String, name: String, size: Number, day: String, state: { type: String, default: 'pending' }, purgeAt: Date, expiresAt: { type: Date, index: true } }));
