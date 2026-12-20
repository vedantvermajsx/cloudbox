import { env } from '../../config/env.js';
import * as storage from '../../storage/filebase.adapter.js';

export async function view(asset, withUrls = true, withQualities = withUrls, stable = false) {
  const { _id, originalName, category, size, visibility, status, createdAt } = asset;
  const thumbMime = category === 'video' ? 'image/jpeg' : asset.mimeType;

  const qualities = (asset.qualities || [])
    .slice()
    .sort((first, second) => (parseInt(second.label) || 0) - (parseInt(first.label) || 0));

  const [urls, qualityViews] = withUrls
    ? await Promise.all([
        Promise.all([
          storage.generateDownloadUrl(asset, false, undefined, undefined, stable),
          storage.generateDownloadUrl(asset, true),
          asset.variants?.micro
            ? storage.generateDownloadUrl(asset, false, asset.variants.micro, thumbMime)
            : null,
          asset.variants?.thumb
            ? storage.generateDownloadUrl(asset, false, asset.variants.thumb, thumbMime)
            : null,
        ]),
        withQualities &&
          Promise.all(
            qualities.map(async (quality) => ({
              label: quality.label,
              size: quality.key === asset.objectKey && !quality.size ? size : quality.size,
              url: await storage.generateDownloadUrl(asset, false, quality.key, quality.mime, stable),
              downloadUrl: await storage.generateDownloadUrl(asset, true, quality.key, quality.mime),
            })),
          ),
      ])
    : [null, false];

  return {
    _id,
    originalName,
    category,
    size,
    visibility,
    status,
    createdAt,
    ...(visibility === 'public' && asset.publicId && { publicUrl: `${env.CLIENT_URL}/p/${asset.publicId}` }),
    ...(urls && {
      url: urls[0],
      downloadUrl: urls[1],
      ...(urls[2] && { microUrl: urls[2] }),
      ...(urls[3] && { thumbUrl: urls[3] }),
      ...(qualityViews?.length && { qualities: qualityViews }),
    }),
  };
}
