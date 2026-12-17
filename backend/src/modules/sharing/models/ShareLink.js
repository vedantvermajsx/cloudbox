import { model, Schema } from 'mongoose';
export default model('ShareLink', new Schema({ assetId: { type: String, index: true }, ownerId: { type: String, index: true }, tokenHash: { type: String, unique: true },
  tokenEnc: String, expiresAt: { type: Date, expires: 0 }, createdAt: { type: Date, default: Date.now } }));
