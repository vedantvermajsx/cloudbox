import UploadReservation from '../../models/UploadReservation.js';
import { cache, tags } from '../../services/cache.service.js';
import { UPLOAD_CACHE_TTL, UPLOAD_GLOBAL_TTL } from './shared.js';

export async function heldBytes(userId) {
  const match = { ...(userId && { userId }), state: { $ne: 'done' } };
  const cacheOptions = userId
    ? { ttl: UPLOAD_CACHE_TTL, tags: [tags.userUploads(userId)] }
    : { ttl: UPLOAD_GLOBAL_TTL };

  const result = await cache.wrap(`uploads:held:${userId || 'all'}`, cacheOptions, async () => {
    const rows = await UploadReservation.aggregate([
      { $match: match },
      { $group: { _id: null, total: { $sum: '$size' } } },
    ]);
    return { total: rows[0]?.total || 0 };
  });
  return result.total;
}
