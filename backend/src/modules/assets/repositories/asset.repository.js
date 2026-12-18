// Barrel: each function lives in its own file under ./asset/ . Import from here to keep existing paths working.
import { newPublicId } from '../models/Asset.js';
import { newObjectId } from '../../../shared/repository/helpers.js';
import { findOwnedReady } from './asset/findOwnedReady.js';
import { findReadyById } from './asset/findReadyById.js';
import { findByIds } from './asset/findByIds.js';
import { findPublicByPublicId } from './asset/findPublicByPublicId.js';
import { findReadyVariants } from './asset/findReadyVariants.js';
import { findMissingVariants } from './asset/findMissingVariants.js';
import { findPage } from './asset/findPage.js';
import { findChildren } from './asset/findChildren.js';
import { findDeleting } from './asset/findDeleting.js';
import { exists } from './asset/exists.js';
import { existsVariant } from './asset/existsVariant.js';
import { findNames } from './asset/findNames.js';
import { usageByCategory } from './asset/usageByCategory.js';
import { totalSize } from './asset/totalSize.js';
import { create } from './asset/create.js';
import { update } from './asset/update.js';
import { setVariantKey } from './asset/setVariantKey.js';
import { addQuality } from './asset/addQuality.js';
import { markDeleting } from './asset/markDeleting.js';
import { deleteMany } from './asset/deleteMany.js';
import { assignMissingPublicIds } from './asset/assignMissingPublicIds.js';

export const assetRepository = {
  newId: newObjectId,
  findOwnedReady,
  findReadyById,
  findByIds,
  findPublicByPublicId,
  findReadyVariants,
  findMissingVariants,
  findPage,
  findChildren,
  findDeleting,
  exists,
  existsVariant,
  findNames,
  usageByCategory,
  totalSize,
  create,
  update,
  setVariantKey,
  addQuality,
  markDeleting,
  deleteMany,
  assignMissingPublicIds,
};
export { newPublicId };
