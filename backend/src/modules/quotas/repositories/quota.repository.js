// Barrel: each function lives in its own file under ./quota/ . Import from here to keep existing paths working.
import { findDaily } from './quota/findDaily.js';
import { reserveWithin } from './quota/reserveWithin.js';
import { adjust } from './quota/adjust.js';

export const quotaRepository = {
  findDaily,
  reserveWithin,
  adjust,
};
