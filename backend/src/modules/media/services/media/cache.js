import { MEDIA } from '../../constants.js';
import { DiskCache } from './diskCache.js';

export const cache = new DiskCache({ dir: MEDIA.CACHE_DIR, maxBytes: MEDIA.CACHE_BYTES });
