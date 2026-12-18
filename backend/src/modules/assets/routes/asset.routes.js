import { Router } from 'express';
import { owned, view, remove, list, update, dismissFlag } from '../services/asset.service.js';
import { createLink } from '../../sharing/services/sharing.service.js';
import { generateDownloadUrl } from '../../storage/adapters/filebase.adapter.js';
const r = Router();
r.get('/', async (req, res) => res.json(await list(req.userId, req.query)));
r.get('/:id', async (req, res) => res.json(await view(await owned(req.userId, req.params.id), true, true, true)));
r.get('/:id/download', async (req, res) => res.json({ url: await generateDownloadUrl(await owned(req.userId, req.params.id), true) }));
r.patch('/:id', async (req, res) => res.json(await update(req.userId, req.params.id, req.body)));
r.delete('/:id', async (req, res) => { await remove(req.userId, req.params.id); res.json({}); });
r.post('/:id/links', async (req, res) => res.status(201).json(await createLink(req.userId, req.params.id, req.body.expiresIn)));
// safety review: the owner appeals a flag (never auto-deletes; records the dismissal)
r.post('/:id/flag/dismiss', async (req, res) => res.json(await dismissFlag(req.userId, req.params.id)));
export default r;
