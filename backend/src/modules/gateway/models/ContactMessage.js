import { model, Schema } from 'mongoose';

const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  message: { type: String, required: true, trim: true, maxlength: 2000 },
  ip: String,
}, { timestamps: true });

schema.index({ createdAt: -1 });
schema.index({ email: 1, createdAt: -1 });

export default model('ContactMessage', schema);
