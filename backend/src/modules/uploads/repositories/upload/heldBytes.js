import { cache, tags } from '../../../cache/cache.service.js';
import { TTL, GLOBAL_TTL } from './shared.js';
import UploadReservation from '../../models/UploadReservation.js';
import { held } from './held.js';

/** Bytes promised to unfinished uploads: one user (exact) or everyone (may be up to 10 s old). */
export async function heldBytes(userId) {
    const r = await cache.wrap(`uploads:held:${userId || 'all'}`, userId ? { ttl: TTL, tags: [tags.userUploads(userId)] } : { ttl: GLOBAL_TTL },
      async () => ({ n: (await UploadReservation.aggregate([{ $match: held(userId) }, { $group: { _id: null, n: { $sum: '$size' } } }]))[0]?.n || 0 }));
    return r.n;
  }
