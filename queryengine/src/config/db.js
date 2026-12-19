import mongoose from 'mongoose';
import { config } from './env.js';

/** The query engine and the indexer share only this database, never code. */
export async function connectDb() {
  if (!config.mongoUri) throw new Error('MONGODB_URI is required');
  const t = Date.now();
  await mongoose.connect(config.mongoUri, config.mongo);
  const { host, name } = mongoose.connection;
  // Host and database name only — never the URI, which carries credentials.
  console.log(`[query] mongo connected in ${Date.now() - t}ms host=${host} db=${name}`);
  return mongoose.connection;
}

export const dbReady = () => mongoose.connection.readyState === 1;

export async function disconnectDb() {
  await mongoose.disconnect();
  console.log('[query] mongo disconnected');
}
