import { Router } from 'express';
import { getUsage } from '../controllers/quota.controller.js';

const router = Router();

router.get('/', getUsage);

export default router;
