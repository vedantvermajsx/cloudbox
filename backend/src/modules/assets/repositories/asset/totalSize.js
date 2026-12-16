import Asset from '../../models/Asset.js';
import { sum } from './sum.js';
import { cache } from '../../../cache/cache.service.js';
import { TTL, GLOBAL_TTL } from './shared.js';
import { mine } from './mine.js';

/** Stored bytes for one owner (exact), or for everyone when ownerId is omitted (may be up to 10 s old). */
export async function totalSize(ownerId) {
    const run = async () => (await Asset.aggregate([...(ownerId ? [{ $match: { ownerId } }] : []), ...sum('$size')]))[0]?.n || 0;
    // 0 is a real answer here, so wrap it in an object (wrap never stores null/undefined)
    const r = await cache.wrap(`assets:size:${ownerId || 'all'}`, ownerId ? { ttl: TTL, tags: mine(ownerId) } : { ttl: GLOBAL_TTL }, async () => ({ n: await run() }));
    return r.n;
  }
