import { Queue } from '../queue.service.js';
import { sendMail } from '../../notifications/services/email.service.js';

/**
 * Mail producer/consumer queue.
 *
 * Requests only enqueue a message (producer); the worker started in
 * modules/queue/workers/worker.js sends it with retries (consumer). EmailJS
 * accepts one request per second, which sendMail already enforces.
 */
export const mailQueue = new Queue({
  name: 'mail',
  concurrency: 1,
  maxAttempts: 4,
  baseDelayMs: 2_000,
  maxDelayMs: 60_000,
  handler: ({ to, message }) => sendMail(to, message),
});

/** Producer. Optional onFailed runs after the last retry fails. */
export function queueMail(to, message, { onFailed } = {}) {
  return mailQueue.add({ to, message, ...(onFailed && { onFailed }) });
}
