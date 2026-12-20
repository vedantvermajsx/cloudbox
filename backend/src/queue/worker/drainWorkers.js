import { workers } from './workers.js';

export function drainWorkers() {
  return Promise.all(workers.map((worker) => worker.onIdle()));
}
