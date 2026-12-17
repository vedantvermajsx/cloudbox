import { Queue } from '../queue.service.js';
import { failJob, runJob, runVariants } from '../../transformationService/services/runner.service.js';
import { JOB_MAX_ATTEMPTS } from '../../transformationService/presets.js';

/**
 * Media processing queue. One job at a time: encoding is CPU-heavy and the host is small.
 * Job state lives in MongoDB (ProcessingJob); the queue itself is memory-only, so
 * reconcileProcessing() re-queues unfinished jobs after a restart.
 */
export const processQueue = new Queue({
  name: 'processing',
  concurrency: 1,
  maxAttempts: JOB_MAX_ATTEMPTS,
  baseDelayMs: 5_000,
  maxDelayMs: 30_000,
  maxSize: 50,
  handler: item => (item.kind === 'variants' ? runVariants(item.assetId) : runJob(item.jobId)),
  onFailed: item => (item.kind === 'variants'
    ? console.error(`Variants failed for ${item.assetId}`)
    : failJob(item.jobId, 'This file could not be converted. It may be damaged or unsupported.')),
});

export const queueProcessing = jobId => processQueue.add({ jobId });
export const queueVariants = assetId => processQueue.add({ kind: 'variants', assetId });
