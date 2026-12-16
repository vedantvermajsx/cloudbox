import { Router } from 'express';
import { init, initBatch, completeBatch, complete, cancel } from '../services/upload.service.js';
const r = Router();
r.post('/init', async (req, res) => res.json(await init(req.userId, req.body)));
r.post('/init-batch', async (req, res) => res.json({ items: await initBatch(req.userId, req.body.files) }));
r.post('/complete-batch', async (req, res) => res.json({ items: await completeBatch(req.userId, req.body.ids) }));
r.post('/:id/complete', async (req, res) => res.status(201).json({ assetId: await complete(req.userId, req.params.id) }));
r.delete('/:id', async (req, res) => { await cancel(req.userId, req.params.id); res.json({}); });
export default r;
