// Barrel: each function lives in its own file under ./upload/ . Import from here to keep existing paths working.
import { create } from './upload/create.js';
import { createMany } from './upload/createMany.js';
import { deleteMany } from './upload/deleteMany.js';
import { deleteById } from './upload/deleteById.js';
import { findPending } from './upload/findPending.js';
import { claim } from './upload/claim.js';
import { revertToPending } from './upload/revertToPending.js';
import { markDone } from './upload/markDone.js';
import { claimAbandoned } from './upload/claimAbandoned.js';
import { findPurgeable } from './upload/findPurgeable.js';
import { heldBytes } from './upload/heldBytes.js';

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
