import { closeActive } from './processingJob.repository/closeActive.js';
import { countActive } from './processingJob.repository/countActive.js';
import { create } from './processingJob.repository/create.js';
import { deleteFinished } from './processingJob.repository/deleteFinished.js';
import { deleteFinishedMany } from './processingJob.repository/deleteFinishedMany.js';
import { findActive } from './processingJob.repository/findActive.js';
import { findActiveOldest } from './processingJob.repository/findActiveOldest.js';
import { findOwned } from './processingJob.repository/findOwned.js';
import { listActive } from './processingJob.repository/listActive.js';
import { listRecent } from './processingJob.repository/listRecent.js';
import { requeue } from './processingJob.repository/requeue.js';
import { reservedBytes } from './processingJob.repository/reservedBytes.js';
import { setProgress } from './processingJob.repository/setProgress.js';
import { start } from './processingJob.repository/start.js';

export const processingJobRepository = {
  create,
  findOwned,
  listRecent,
  listActive,
  deleteFinished,
  deleteFinishedMany,
  findActive,
  countActive,
  findActiveOldest,
  start,
  closeActive,
  setProgress,
  requeue,
  reservedBytes,
};
