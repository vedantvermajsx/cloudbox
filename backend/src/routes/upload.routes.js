import { Router } from 'express';
import {
  cancelUpload,
  completeUpload,
  completeUploadBatch,
  initUpload,
  initUploadBatch,
} from '../controllers/upload.controller.js';

const router = Router();

router.post('/init', initUpload);
router.post('/init-batch', initUploadBatch);
router.post('/complete-batch', completeUploadBatch);
router.post('/:id/complete', completeUpload);
router.delete('/:id', cancelUpload);

export default router;
