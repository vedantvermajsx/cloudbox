import Asset from '../../models/Asset.js';
import { plain } from '../../utils/repositoryHelpers.js';
import { dropAssetCache } from './shared.js';

export async function update(ownerId, id, { set = {}, unset = [] }) {
  const operations = {
    ...(Object.keys(set).length && { $set: set }),
    ...(unset.length && {
      $unset: Object.fromEntries(unset.map((field) => [field, 1])),
    }),
  };
  const asset = plain(
    await Asset.findOneAndUpdate({ _id: id, ownerId, status: 'ready' }, operations, { new: true }).lean(),
  );
  dropAssetCache(ownerId);
  return asset;
}
