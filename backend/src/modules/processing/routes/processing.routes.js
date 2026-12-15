import { Router } from 'express';
import { create, get, list } from '../services/processing.service.js';
import { convertLimit } from '../../gateway/middleware/rateLimit.js';
const r = Router();
r.post('/', convertLimit, async (req, res) => res.status(202).json(await create(req.userId, req.body)));
r.get('/', async (req, res) => res.json({ items: await list(req.userId) }));
r.get('/:id', async (req, res) => res.json(await get(req.userId, req.params.id)));
export default r;
