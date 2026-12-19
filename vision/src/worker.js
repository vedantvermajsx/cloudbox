import { pathToFileURL } from 'node:url';
import { config } from './config/env.js';
import { connectDb, disconnectDb } from './config/db.js';
import { warmEmbedding } from './services/embedding.service.js';
import { loadNsfw } from './services/safety.service.js';
import { aiQueue } from './queue/jobs.js';
import { sweep } from './services/reconcile.service.js';
import { startStatusServer, stopStatusServer } from './server/statusServer.js';

let timer;
let stopping = false;

/**
 * One sweep, then wait before the next. A sweep that queued work waits for the queue to drain, so a
 * backlog is processed in order instead of being re-scanned and re-queued while it is still in flight.
 * A sweep that queued nothing goes quiet for the long idle cooldown.
 */
async function run() {
  if (stopping) return;
  const queued = await sweep();
  if (stopping) return;
  if (queued > 0) await aiQueue.onIdle();
  if (stopping) return;
  timer = setTimeout(run, queued > 0 ? config.reconcile.activeMs : config.reconcile.idleMs);
  timer.unref?.();
}

/** Boots the indexer: status server first (so host probes answer at once), then MongoDB, models, and the reconcile loop. */
export async function startWorker() {
  console.log('[worker] starting');
  await startStatusServer();
  await connectDb();
  if (config.nsfw.enabled) await loadNsfw();
  console.log('[worker] ready');
  // Load CLIP while the first reconcile sweep runs; analysis jobs that start now join the same in-flight load.
  warmEmbedding().catch((error) => console.warn(`[worker] model pre-warm failed: ${error.message}`));
  void run();
}

/** Stops the reconcile loop and the status server so an in-flight job can finish before exit. */
export async function stopWorker() {
  stopping = true;
  clearTimeout(timer);
  aiQueue.stop();
  await stopStatusServer();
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
