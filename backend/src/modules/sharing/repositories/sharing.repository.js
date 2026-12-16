// Barrel: each function lives in its own file under ./sharing/ . Import from here to keep existing paths working.
import { create } from './sharing/create.js';
import { findActiveByTokenHash } from './sharing/findActiveByTokenHash.js';
import { listActive } from './sharing/listActive.js';
import { countActive } from './sharing/countActive.js';
import { deleteOwned } from './sharing/deleteOwned.js';
import { deleteByAssetIds } from './sharing/deleteByAssetIds.js';

export const sharingRepository = {
  create,
  findActiveByTokenHash,
  listActive,
  countActive,
  deleteOwned,
  deleteByAssetIds,
};
