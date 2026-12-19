import mongoose from 'mongoose';
import { config } from './env.js';

/** The worker and the API only share a database, never code: both connect to the same MongoDB. */
export async function connectDb() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is required');
  const t = Date.now();
  await mongoose.connect(config.mongoUri);
  console.log(`[worker] mongo connected in ${Date.now() - t}ms`);
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
  console.log('[worker] mongo disconnected');
}
