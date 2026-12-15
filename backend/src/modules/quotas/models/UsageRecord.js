import { model, Schema } from 'mongoose';
export default model('UsageRecord', new Schema({ _id: String, used: { type: Number, default: 0 }, reserved: { type: Number, default: 0 } }));
