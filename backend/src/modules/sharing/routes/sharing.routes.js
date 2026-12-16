import { Router } from 'express';
import { resolveShared, listLinks, revokeLink } from '../services/sharing.service.js';
export const shared = Router().get('/:key', async (req, res) => res.json(await resolveShared(req.params.key)));
export const links = Router()
  .get('/', async (req, res) => res.json({ items: await listLinks(req.userId) }))
  .delete('/:id', async (req, res) => { await revokeLink(req.userId, req.params.id); res.json({}); });
