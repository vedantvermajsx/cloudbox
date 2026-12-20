import { newPublicId } from '../models/Asset.js';
import { newObjectId } from '../utils/repositoryHelpers.js';
import { addQuality } from './asset.repository/addQuality.js';
import { assignMissingPublicIds } from './asset.repository/assignMissingPublicIds.js';
import { create } from './asset.repository/create.js';
import { deleteMany } from './asset.repository/deleteMany.js';
import { existsVariant } from './asset.repository/existsVariant.js';
import { findByIds } from './asset.repository/findByIds.js';
import { findDeleting } from './asset.repository/findDeleting.js';
import { findDeletingById } from './asset.repository/findDeletingById.js';
import { findMissingVariants } from './asset.repository/findMissingVariants.js';
import { findNames } from './asset.repository/findNames.js';
import { findOwnedReady } from './asset.repository/findOwnedReady.js';
import { findPage } from './asset.repository/findPage.js';
import { findPublicByPublicId } from './asset.repository/findPublicByPublicId.js';
import { findReadyById } from './asset.repository/findReadyById.js';
import { markDeleting } from './asset.repository/markDeleting.js';
import { setVariantKey } from './asset.repository/setVariantKey.js';
import { totalSize } from './asset.repository/totalSize.js';
import { update } from './asset.repository/update.js';
import { usageByCategory } from './asset.repository/usageByCategory.js';

export const assetRepository = {
  newId: newObjectId,
  findOwnedReady,
  findReadyById,
  findByIds,
  findPublicByPublicId,
  findMissingVariants,
  findPage,
  findDeleting,
  findDeletingById,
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
