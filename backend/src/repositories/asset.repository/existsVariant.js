import Asset from '../../models/Asset.js';

export async function existsVariant(assetId, label) {
  return Boolean(await Asset.exists({ _id: assetId, 'qualities.label': label, status: 'ready' }));
}
