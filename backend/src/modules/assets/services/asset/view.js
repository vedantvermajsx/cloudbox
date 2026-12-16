import { assetRepository } from '../../repositories/asset.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { env } from '../../../../config/env.js';

/** Never exposes the object key or owner id. */
export async function view(a, withUrls = true, withQualities = withUrls, stable = false) {
  const {
    _id,
    originalName,
    category,
    size,
    visibility,
    status,
    createdAt,
    sourceId,
    variant,
  } = a;
  const thumbMime = a.category === "video" ? "image/jpeg" : a.mimeType;
  const children = withQualities && a.category === "video" && !a.sourceId
    ? await assetRepository.findReadyVariants(a.ownerId, a.id)
    : [];
  const [urls, qualities] = withUrls ? await Promise.all([
    Promise.all([
      storage.generateDownloadUrl(a, false, undefined, undefined, stable),
      storage.generateDownloadUrl(a, true),
      a.variants?.micro ? storage.generateDownloadUrl(a, false, a.variants.micro, thumbMime) : null,
      a.variants?.thumb ? storage.generateDownloadUrl(a, false, a.variants.thumb, thumbMime) : null,
    ]),
    Promise.all(children.map(async c => ({
      _id: c._id,
      label: c.variant,
      size: c.size,
      url: await storage.generateDownloadUrl(c, false, undefined, undefined, stable),
      downloadUrl: await storage.generateDownloadUrl(c, true),
    }))),
  ]) : [null, []];
  qualities.sort((x, y) => (parseInt(y.label) || 0) - (parseInt(x.label) || 0));
  return {
    _id,
    originalName,
    category,
    size,
    visibility,
    status,
    createdAt,
    ...(variant && { sourceId, variant }),
    ...(visibility === "public" &&
      a.publicId && { publicUrl: `${env.CLIENT_URL}/p/${a.publicId}` }),
    ...(urls && {
      url: urls[0],
      downloadUrl: urls[1],
      ...(urls[2] && { microUrl: urls[2] }),
      ...(urls[3] && { thumbUrl: urls[3] }),
      ...(qualities.length && { qualities }),
    }),
  };
}
