import { Router } from 'express';
import ShareLink from '../models/ShareLink.js';
import Asset from '../../assets/models/Asset.js';
import { resolveShared } from '../services/sharing.service.js';
import { fail } from '../../../shared/errors/AppError.js';
export const shared = Router().get('/:key', async (req, res) => res.json(await resolveShared(req.params.key)));
export const links = Router()
  .get('/', async (req, res) => {
    const found = await ShareLink.find({ ownerId: req.userId, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
    const names = new Map((await Asset.find({ _id: { $in: found.map(l => l.assetId) } })).map(a => [a.id, a.originalName]));
    // only token hashes are stored, so existing addresses cannot be shown again
    res.json({ items: found.map(l => ({ _id: l.id, assetId: l.assetId, assetName: names.get(l.assetId), expiresAt: l.expiresAt })) });
  })
  .delete('/:id', async (req, res) => {
    if (!await ShareLink.findOneAndDelete({ _id: req.params.id, ownerId: req.userId })) fail(404, 'Link not found');
    res.json({});
  });
