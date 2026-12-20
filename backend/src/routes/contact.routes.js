import { Router } from 'express';
import { submitContact } from '../controllers/contact.controller.js';
import { contactEmailLimit, contactIpLimit } from '../middleware/rateLimit.js';

const router = Router();

router.post('/', contactIpLimit, contactEmailLimit, submitContact);

export default router;
