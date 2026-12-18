import { pathToFileURL } from 'node:url';
import { config } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { loadNsfw } from './services/safety.service.js';
import { aiQueue } from './queue/jobs.js';
import { sweep } from './services/reconcile.service.js';
import { startQueryServer, stopQueryServer } from './server/queryServer.js';

let timer;
let stopping = false;

function schedule() {
  if (stopping) return;
  timer = setTimeout(async () => {
    await sweep();
    schedule();
  }, config.reconcile.intervalMs);
  timer.unref?.();
}

/** Boots the worker: connect to MongoDB, warm the NSFW model if it is on, serve queries, reconcile on a timer. */
export async function startWorker() {
  await connectDb();
  if (config.nsfw.enabled) await loadNsfw();
  await startQueryServer();
  console.log('[worker] ready');
  await sweep();
  schedule();
}

/** Stops the reconcile loop and the query server so an in-flight job can finish before exit. */
export async function stopWorker() {
  stopping = true;
  clearTimeout(timer);
  aiQueue.stop();
  await stopQueryServer();
  await disconnectDb();
}

// `npm start` runs this file directly; importing it (tests, tooling) only exposes start/stop.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const shutdown = async () => {
    await stopWorker();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  startWorker().catch((error) => {
    console.error(`[worker] failed to start: ${error.message}`);
    process.exit(1);
  });
}
