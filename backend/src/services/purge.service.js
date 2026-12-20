import { assetRepository } from "../repositories/asset.repository.js";
import { sharingRepository } from "../repositories/sharing.repository.js";
import * as storage from "../storage/filebase.adapter.js";

export async function purgeAsset(asset) {
  const objectKeys = [
    ...new Set([
      asset.objectKey,
      ...Object.values(asset.variants || {}).filter(
        (key) => typeof key === "string" && key,
      ),
      ...(asset.qualities || []).map((quality) => quality.key).filter(Boolean),
    ]),
  ];

  await Promise.all([
    ...objectKeys.map((key) => storage.deleteObject(key)),
    storage.deleteByPrefix(`derived/${asset._id}/`),
    storage.deleteByPrefix(`users/${asset.ownerId}/variants/${asset._id}-`),
  ]);

  await sharingRepository.deleteByAssetIds(asset.ownerId, [asset._id]);
  await assetRepository.deleteMany(asset.ownerId, [asset._id]);
}
