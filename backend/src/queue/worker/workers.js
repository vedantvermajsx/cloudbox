import { indexQueue } from '../indexVariant.job.js';
import { processQueue } from '../processAsset.job.js';
import { mailQueue } from '../sendMail.job.js';
import { uploadQueue } from '../uploadVariant.job.js';

export const workers = [mailQueue, processQueue, uploadQueue, indexQueue];
