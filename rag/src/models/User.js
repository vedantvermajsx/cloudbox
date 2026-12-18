import { model, Schema } from 'mongoose';

// Trimmed copy of the API's User schema: this worker only ever reads the owner's settings, and only the
// `aiContentAccess` switch matters to it.
const userSchema = new Schema(
  {
    settings: { image: [Number], video: [Number], aiContentAccess: Boolean },
  },
  { timestamps: true },
);

export default model('User', userSchema);
