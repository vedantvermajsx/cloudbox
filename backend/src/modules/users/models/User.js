import { model, Schema } from 'mongoose';
export default model('User', new Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  passwordHash: String,
  // Selected media presets per category; applied to every new upload. Missing means "use the defaults".
  settings: { image: [Number], video: [Number] },
}, { timestamps: true }));
