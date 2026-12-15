import { Router } from 'express';
import Asset from '../../assets/models/Asset.js';
import ShareLink from '../../sharing/models/ShareLink.js';
import UsageRecord from '../models/UsageRecord.js';
import { today } from '../services/quota.service.js';
import { DAILY_BYTES, STORAGE_BYTES } from '../../../shared/constants/limits.js';
export default Router().get('/', async (req, res) => {
  const [groups, record, links] = await Promise.all([
    Asset.aggregate([{ $match: { ownerId: req.userId } }, { $group: { _id: '$category', bytes: { $sum: '$size' }, n: { $sum: 1 } } }]),
    UsageRecord.findById(`${req.userId}:${today()}`),
    ShareLink.countDocuments({ ownerId: req.userId, expiresAt: { $gt: new Date() } })]);
  res.json({ by: Object.fromEntries(groups.map(g => [g._id, g.bytes])), storedBytes: groups.reduce((s, g) => s + g.bytes, 0), count: groups.reduce((s, g) => s + g.n, 0),
    totalBytes: STORAGE_BYTES, dailyBytes: record?.used || 0, pendingBytes: record?.reserved || 0, dailyLimit: DAILY_BYTES, links });
});
