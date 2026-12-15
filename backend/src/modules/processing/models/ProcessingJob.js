import { model, Schema } from 'mongoose';
const { ObjectId } = Schema.Types;
const schema = new Schema({
  userId: { type: String, required: true },
  assetId: { type: ObjectId, required: true },
  outputAssetId: { type: ObjectId, required: true }, // fixed up front so a retry never creates a second copy
  category: String,
  resolution: Number,
  outputName: String,
  status: { type: String, default: 'queued' },
  progress: { type: Number, default: 0 },
  reservedBytes: { type: Number, default: 0 },
  day: String,
  attempts: { type: Number, default: 0 },
  error: String,
  startedAt: Date,
  finishedAt: Date,
  purgeAt: Date, // set when finished; jobs hold no quota, so a TTL index is safe here
}, { timestamps: true });
schema.index({ userId: 1, createdAt: -1 });
schema.index({ userId: 1, status: 1 });
schema.index({ purgeAt: 1 }, { expireAfterSeconds: 0 });
export default model('ProcessingJob', schema);
