import { config } from '../config/env.js';
import { clearAiData, runAnalysis } from '../services/analysis.service.js';
import { runSafetyScan } from '../services/safety.service.js';
import { AiQueue } from './AiQueue.js';

// Every AI job shares this one low-concurrency queue (jobs run one at a time, so inference can never
// starve the API's own thumbnail/email queues — those live in a separate process). The NSFW scan handler
// is kept even though the scan is off by default; the worker only enqueues it when AI_NSFW_ENABLED=true.
const handlers = {
  scanSafety: (id) => runSafetyScan(id),
  analyzeAsset: (id) => runAnalysis(id),
  clearAiData: (ownerId) => clearAiData(ownerId),
};

export const aiQueue = new AiQueue({
  concurrency: config.queue.concurrency,
  handler: async ({ type, id }) => {
    const run = handlers[type];
    if (!run) throw new Error(`Unknown AI job type: ${type}`);
    return run(id);
  },
});

/** Enqueues a job, de-duplicated by type+id so overlapping reconcile sweeps cannot pile up the same work. */
export const enqueue = (type, id) => aiQueue.add({ type, id }, `${type}:${id}`);
