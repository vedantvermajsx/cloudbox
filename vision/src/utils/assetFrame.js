/**
 * The single image the worker reads for an asset: the original for images, the API-extracted thumb for
 * videos (undefined until that thumb exists, so callers treat it as "not ready yet"). Used by both the
 * safety scan and the content analysis.
 */
export const frameKeyOf = (asset) => (asset.category === 'video' ? asset.variants?.thumb : asset.objectKey);
