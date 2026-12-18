import { model, Schema } from 'mongoose';
export default model('User', new Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  passwordHash: String,
  // Selected media presets per category; applied to every new upload. Missing means "use the defaults".
  // aiContentAccess is opt-in (default off): content analysis (tags/embeddings/text) and meaning-search
  // run only while it is true. The always-on safety scan is independent of this flag.
  settings: { image: [Number], video: [Number], aiContentAccess: { type: Boolean, default: false } },
}, { timestamps: true }));
