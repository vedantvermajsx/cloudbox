import { make } from './make.js';

// Separate from apiLimit: a page of thumbnails must not use up the quota of the JSON API. Cache hits are cheap; the
// expensive misses are bounded by the concurrency lanes in the media engine.
export const mediaLimit = make(3000, 15 * 60_000);
