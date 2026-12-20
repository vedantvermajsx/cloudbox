import { Router } from 'express';
import {
  createAssetLink,
  deleteAsset,
  deleteAssets,
  dismissAssetFlag,
  downloadAsset,
  getAsset,
  listAssets,
  updateAsset,
} from '../controllers/asset.controller.js';

const router = Router();

router.get('/', listAssets);
router.post('/delete', deleteAssets);
router.get('/:id', getAsset);
router.get('/:id/download', downloadAsset);
router.patch('/:id', updateAsset);
router.delete('/:id', deleteAsset);
router.post('/:id/links', createAssetLink);
router.post('/:id/flag/dismiss', dismissAssetFlag);

export default router;
