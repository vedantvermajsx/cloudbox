import mongoose from 'mongoose';
import { config } from './env.js';

/** The worker and the API only share a database, never code: both connect to the same MongoDB. */
export async function connectDb() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is required');
  await mongoose.connect(config.mongoUri);
  return mongoose.connection;
}

export function disconnectDb() {
  return mongoose.disconnect();
}
