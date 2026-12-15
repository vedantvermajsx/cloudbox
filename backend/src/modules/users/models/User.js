import { model, Schema } from 'mongoose';
export default model('User', new Schema({ name: String, email: { type: String, unique: true, required: true }, passwordHash: String }, { timestamps: true }));
