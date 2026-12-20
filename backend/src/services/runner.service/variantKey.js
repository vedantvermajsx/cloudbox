export function variantKey(ownerId, assetId, name, ext) {
  return `users/${ownerId}/variants/${assetId}-${name}.${ext}`;
}
