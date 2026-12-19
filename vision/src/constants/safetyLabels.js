// The classifier picks its own label names, so unsafe classes are matched by substring. Anything that
// does not match falls back to the single highest-scoring class.
export const UNSAFE = /nsfw|porn|explicit|nude|nudity|hentai|sexy|unsafe/i;
