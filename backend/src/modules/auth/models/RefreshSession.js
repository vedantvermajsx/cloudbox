import { model, Schema } from 'mongoose';
// _id is the session, jti is the only refresh token currently valid for it
export default model('RefreshSession', new Schema({ _id: String, jti: String, userId: { type: String, index: true }, remember: Boolean, expiresAt: { type: Date, expires: 0 } }));
