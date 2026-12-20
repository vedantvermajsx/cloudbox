import { claim } from './upload.repository/claim.js';
import { claimAbandoned } from './upload.repository/claimAbandoned.js';
import { create } from './upload.repository/create.js';
import { createMany } from './upload.repository/createMany.js';
import { deleteById } from './upload.repository/deleteById.js';
import { deleteMany } from './upload.repository/deleteMany.js';
import { findPending } from './upload.repository/findPending.js';
import { findPurgeable } from './upload.repository/findPurgeable.js';
import { heldBytes } from './upload.repository/heldBytes.js';
import { markDone } from './upload.repository/markDone.js';
import { revertToPending } from './upload.repository/revertToPending.js';

export const uploadRepository = {
  create,
  createMany,
  deleteMany,
  deleteById,
  findPending,
  claim,
  revertToPending,
  markDone,
  claimAbandoned,
  findPurgeable,
  heldBytes,
};
