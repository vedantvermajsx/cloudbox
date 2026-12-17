// Barrel: each function lives in its own file under ./processingJob/ . Import from here to keep existing paths working.
import { create } from './processingJob/create.js';
import { findOwned } from './processingJob/findOwned.js';
import { listRecent } from './processingJob/listRecent.js';
import { findActive } from './processingJob/findActive.js';
import { countActive } from './processingJob/countActive.js';
import { findActiveOldest } from './processingJob/findActiveOldest.js';
import { start } from './processingJob/start.js';
import { closeActive } from './processingJob/closeActive.js';
import { setProgress } from './processingJob/setProgress.js';
import { requeue } from './processingJob/requeue.js';
import { reservedBytes } from './processingJob/reservedBytes.js';

export const processingJobRepository = {
  create,
  findOwned,
  listRecent,
  findActive,
  countActive,
  findActiveOldest,
  start,
  closeActive,
  setProgress,
  requeue,
  reservedBytes,
};
