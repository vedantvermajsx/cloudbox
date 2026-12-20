import { workers } from './workers.js';

export function workerStats() {
  return Object.fromEntries(workers.map((worker) => [worker.name, worker.stats]));
}
