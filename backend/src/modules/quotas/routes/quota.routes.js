import { Router } from 'express';
import { usageSummary } from '../services/quota.service.js';
export default Router().get('/', async (req, res) => res.json(await usageSummary(req.userId)));
