import { adjust } from './quota.repository/adjust.js';
import { findDaily } from './quota.repository/findDaily.js';
import { reserveWithin } from './quota.repository/reserveWithin.js';

export const quotaRepository = {
  findDaily,
  reserveWithin,
  adjust,
};
