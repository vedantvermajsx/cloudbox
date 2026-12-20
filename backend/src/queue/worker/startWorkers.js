import { workers } from './workers.js';

export function startWorkers() {
  for (const worker of workers) worker.start();
}
