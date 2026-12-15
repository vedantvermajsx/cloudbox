import { model, Schema } from 'mongoose';
// capped: the log can never grow past 50 MB, the oldest entries are dropped first
export default model('AuditLog', new Schema({ at: Date, level: String, method: String, path: String, status: Number, ms: Number, ip: String,
  userId: String, target: String, email: String, error: String, agent: String }, { capped: { size: 50 * 1024 ** 2 }, versionKey: false }));
