import { mailQueue } from '../jobs/sendMail.job.js';

import { processQueue } from '../jobs/processAsset.job.js';
import { uploadQueue } from '../jobs/uploadVariant.job.js';
import { indexQueue } from '../jobs/indexVariant.job.js';

const workers = [mailQueue, processQueue, uploadQueue, indexQueue];

/** Consumers are started in app.js so the API and tests use the same setup. */
export function startWorkers() {
  for (const worker of workers) worker.start();
}

export function stopWorkers() {
  for (const worker of workers) worker.stop();
}

/** Wait for queued mail to finish; used during a graceful shutdown. */
export function drainWorkers() {
  return Promise.all(workers.map(worker => worker.onIdle()));
}

export function workerStats() {
  return Object.fromEntries(workers.map(worker => [worker.name, worker.stats]));
}
