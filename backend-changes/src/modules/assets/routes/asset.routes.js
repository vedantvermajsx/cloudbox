import { Router } from 'express';
import Asset, { newPublicId } from '../models/Asset.js';
import { owned, view, remove } from '../services/asset.service.js';
import { createLink } from '../../sharing/services/sharing.service.js';
import { generateDownloadUrl } from '../../storage/adapters/filebase.adapter.js';
import { extensionOf } from '../../../shared/constants/fileTypes.js';
import { fail, str } from '../../../shared/errors/AppError.js';
const r = Router();
const SORTS = { date: { createdAt: -1 }, name: { originalName: 1 }, size: { size: -1 } };
r.get('/', async (req, res) => {
  const { search, category, sort } = req.query, page = Math.max(1, parseInt(req.query.page) || 1);
  const filter = { ownerId: req.userId, status: 'ready', sourceId: { $exists: false } };
  if (search) filter.originalName = { $regex: str(search, 'search').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' };
  if (category) filter.category = str(category, 'category');
  const [docs, total] = await Promise.all([Asset.find(filter).sort(SORTS[sort] || SORTS.date).skip((page - 1) * 100).limit(100), Asset.countDocuments(filter)]);
  res.json({ items: await Promise.all(docs.map(a => view(a, a.category === 'image' || a.category === 'video', false, true))), pages: Math.ceil(total / 100) });
});
r.get('/:id', async (req, res) => res.json(await view(await owned(req.userId, req.params.id), true, true, true)));
r.get('/:id/download', async (req, res) => res.json({ url: await generateDownloadUrl(await owned(req.userId, req.params.id), true) }));
r.patch('/:id', async (req, res) => {
  const a = await owned(req.userId, req.params.id), { originalName, visibility } = req.body;
  if (originalName !== undefined) {
    const name = str(originalName, 'filename', 255);
    if (/[/\\\x00-\x1f]/.test(name) || extensionOf(name) !== a.extension) fail(400, `Keep the .${a.extension} extension and avoid slashes`);
    a.originalName = name;
  }
  if (visibility !== undefined) a.visibility = ['public', 'private'].includes(visibility) ? visibility : fail(400, 'Invalid visibility');
  // unpublishing drops the ID, so publishing again gives a new address
  a.publicId = a.visibility === 'public' ? a.publicId || newPublicId() : undefined;
  await a.save();
  res.json(await view(a, true, true, true));
});
r.delete('/:id', async (req, res) => { await remove(req.userId, req.params.id); res.json({}); });
r.post('/:id/links', async (req, res) => res.status(201).json(await createLink(req.userId, req.params.id, req.body.expiresIn)));
export default r;
