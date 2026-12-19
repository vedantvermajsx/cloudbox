import { pathToFileURL } from 'node:url';
import { connectDb, disconnectDb } from './config/db.js';
import { startQueryServer, stopQueryServer } from './server/queryServer.js';

/** Boots the query engine: listen first (host probes answer at once), then MongoDB. The CLIP text tower loads lazily on the first query. */
export async function startQuery() {
  console.log('[query] starting');
  const t = Date.now();
  await startQueryServer();
  await connectDb();
  console.log(`[query] ready in ${Date.now() - t}ms`);
}

export async function stopQuery() {
  await stopQueryServer();
  await disconnectDb();
}

// `npm start` runs this file directly; importing it (tests, tooling) only exposes start/stop.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const shutdown = async () => {
    await stopQuery();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  startQuery().catch((error) => {
    console.error(`[query] failed to start: ${error.message}`);
    process.exit(1);
  });
}
