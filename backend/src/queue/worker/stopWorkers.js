import { workers } from './workers.js';

export function stopWorkers() {
  for (const worker of workers) worker.stop();
}
