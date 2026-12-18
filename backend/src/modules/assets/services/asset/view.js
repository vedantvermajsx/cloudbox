import { assetRepository } from '../../repositories/asset.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { env } from '../../../../config/env.js';

/**
 * Public shape of a file. Never exposes the object key or owner id.
 *
 * `qualities` are the variants generated on upload (micro/thumb live in `variants`): each is stored on the
 * document by the index queue, so no work happens here. `conversions` are the separate files the converter
 * creates from an image or video (child documents); they are only listed on the source file's own view.
 */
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
  const thumbMime = category === "video" ? "image/jpeg" : a.mimeType;
  // Only the flag and the opt-in tags are public. nsfwScore, embedding and extracted text never leave
  // the server.
  const ai = a.ai && { flagged: !!a.ai.flagged, tags: a.ai.tags || [] };

  const children = withQualities && ['image', 'video'].includes(category) && !sourceId
    ? await assetRepository.findReadyVariants(a.ownerId, a.id)
    : [];
  const qualities = (a.qualities || [])
    .slice()
    .sort((x, y) => (parseInt(y.label) || 0) - (parseInt(x.label) || 0));

  const [urls, qualityViews, conversionViews] = withUrls ? await Promise.all([
    Promise.all([
      storage.generateDownloadUrl(a, false, undefined, undefined, stable),
      storage.generateDownloadUrl(a, true),
      a.variants?.micro ? storage.generateDownloadUrl(a, false, a.variants.micro, thumbMime) : null,
      a.variants?.thumb ? storage.generateDownloadUrl(a, false, a.variants.thumb, thumbMime) : null,
    ]),
    withQualities && Promise.all(qualities.map(async q => ({
      label: q.label,
      size: q.size,
      url: await storage.generateDownloadUrl(a, false, q.key, q.mime, stable),
      downloadUrl: await storage.generateDownloadUrl(a, true, q.key, q.mime),
    }))),
    withQualities && Promise.all(children.map(async c => ({
      _id: c._id,
      label: c.variant,
      size: c.size,
      url: await storage.generateDownloadUrl(c, false, undefined, undefined, stable),
      downloadUrl: await storage.generateDownloadUrl(c, true),
    }))),
  ]) : [null, false, false];
  return {
    _id,
    originalName,
    category,
    size,
    visibility,
    status,
    createdAt,
    ...(ai && { ai }),
    ...(variant && { sourceId, variant }),
    ...(visibility === "public" &&
      a.publicId && { publicUrl: `${env.CLIENT_URL}/p/${a.publicId}` }),
    ...(urls && {
      url: urls[0],
      downloadUrl: urls[1],
      ...(urls[2] && { microUrl: urls[2] }),
      ...(urls[3] && { thumbUrl: urls[3] }),
      ...(qualityViews?.length && { qualities: qualityViews }),
      ...(conversionViews?.length && { conversions: conversionViews }),
    }),
  };
}
