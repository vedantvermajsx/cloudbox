import {
  assetRepository,
  newPublicId,
} from "../repositories/asset.repository.js";
import { fail, str } from "../errors/AppError.js";
import * as storage from "../storage/filebase.adapter.js";
import { env } from "../config/env.js";
import { sharingRepository } from "../repositories/sharing.repository.js";
import { userRepository } from "../repositories/user.repository.js";
import { extensionOf } from "../constants/fileTypes.js";

const SEMANTIC_LIMIT = 60;
const isPreviewable = (a) => a.category === "image" || a.category === "video";

export async function view(
  a,
  withUrls = true,
  withQualities = withUrls,
  stable = false,
) {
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

  const children =
    withQualities && ["image", "video"].includes(category) && !sourceId
      ? await assetRepository.findReadyVariants(a.ownerId, a.id)
      : [];
  const qualities = (a.qualities || [])
    .slice()
    .sort((x, y) => (parseInt(y.label) || 0) - (parseInt(x.label) || 0));

  const [urls, qualityViews, conversionViews] = withUrls
    ? await Promise.all([
        Promise.all([
          storage.generateDownloadUrl(a, false, undefined, undefined, stable),
          storage.generateDownloadUrl(a, true),
          a.variants?.micro
            ? storage.generateDownloadUrl(a, false, a.variants.micro, thumbMime)
            : null,
          a.variants?.thumb
            ? storage.generateDownloadUrl(a, false, a.variants.thumb, thumbMime)
            : null,
        ]),
        withQualities &&
          Promise.all(
            qualities.map(async (q) => ({
              label: q.label,
              size: q.size,
              url: await storage.generateDownloadUrl(
                a,
                false,
                q.key,
                q.mime,
                stable,
              ),
              downloadUrl: await storage.generateDownloadUrl(
                a,
                true,
                q.key,
                q.mime,
              ),
            })),
          ),
        withQualities &&
          Promise.all(
            children.map(async (c) => ({
              _id: c._id,
              label: c.variant,
              size: c.size,
              url: await storage.generateDownloadUrl(
                c,
                false,
                undefined,
                undefined,
                stable,
              ),
              downloadUrl: await storage.generateDownloadUrl(c, true),
            })),
          ),
      ])
    : [null, false, false];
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
      ...(qualityViews?.length && { qualities: qualityViews }),
      ...(conversionViews?.length && { conversions: conversionViews }),
    }),
  };
}

export async function remove(userId, id) {
  const a = await owned(userId, id);
  const children = await assetRepository.findChildren(a.id);
  const targets = [a, ...children],
    ids = targets.map((t) => t._id);
  await assetRepository.markDeleting(userId, ids);
  await sharingRepository.deleteByAssetIds(userId, ids);
  const keys = targets.flatMap((t) => [
    t.objectKey,
    ...Object.values(t.variants || {}).filter(
      (k) => typeof k === "string" && k,
    ),
    ...(t.qualities || []).map((q) => q.key).filter(Boolean),
  ]);
  await Promise.all(keys.map((k) => storage.deleteObject(k)))
    .then(() => assetRepository.deleteMany(userId, ids))
    .catch((e) => console.error(e.message));
}

async function semanticSearch(userId, text, limit = 60) {
  const profile = await userRepository.findProfileById(userId);
  

  if (profile?.settings?.aiContentAccess !== true) return null;
  try {
    const res = await fetch(`${env.AI_QUERY_URL}/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(env.AI_QUERY_TOKEN && { "x-ai-token": env.AI_QUERY_TOKEN }),
      },
      body: JSON.stringify({ ownerId: String(userId), text, limit }),
      signal: AbortSignal.timeout(env.AI_QUERY_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error(`Meaning search failed: AI worker responded ${res.status}`);
      return null;
    }
    const body = await res.json().catch(() => null);
    console.log(body.ids);
    return Array.isArray(body?.ids) ? body.ids.map(String) : null;
  } catch (error) {
    console.error(`Meaning search unavailable: ${error.message}`);
    return null;
  }
}

export async function list(userId, query) {
  const { search, category, sort, flagged } = query;
  const page = Math.max(1, parseInt(query.page) || 1),
    per = Math.min(20, Math.max(1, parseInt(query.limit) || 20));
  const term = search ? str(search, "search") : undefined;
  const semantic =
    query.semantic === "1" ||
    query.semantic === "true" ||
    query.semantic === true;

  if (semantic && term) {
    const ids = await semanticSearch(userId, term, SEMANTIC_LIMIT);

    if (ids) {
      const order = new Map(ids.map((id, i) => [id, i]));
      const matched = (await assetRepository.findByIds(userId, ids))
        .filter((a) => !category || a.category === category)
        .sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
      const slice = matched.slice((page - 1) * per, page * per);
      return {
        items: await Promise.all(
          slice.map((a) => view(a, isPreviewable(a), false, true)),
        ),
        pages: Math.max(1, Math.ceil(matched.length / per)),
        aiSearchAvailable: true,
      };
    }
  }

  const { items, total } = await assetRepository.findPage(userId, {
    search: term,
    category: category ? str(category, "category") : undefined,
    sort,
    page,
    per,
    flagged: flagged === "true" || flagged === true,
  });
  return {
    items: await Promise.all(
      items.map((a) => view(a, isPreviewable(a), false, true)),
    ),
    pages: Math.ceil(total / per),
    ...(semantic && term && { aiSearchAvailable: false }),
  };
}

export async function update(userId, id, { originalName, visibility }) {
  const a = await owned(userId, id),
    set = {},
    unset = [];
  if (originalName !== undefined) {
    const name = str(originalName, "filename", 255);
    if (/[/\\\x00-\x1f]/.test(name) || extensionOf(name) !== a.extension)
      fail(400, `Keep the .${a.extension} extension and avoid slashes`);
    set.originalName = name;
  }
  const next =
    visibility === undefined
      ? a.visibility
      : ["public", "private"].includes(visibility)
        ? visibility
        : fail(400, "Invalid visibility");
  if (visibility !== undefined) set.visibility = next;
  if (next === "public") set.publicId = a.publicId || newPublicId();
  else unset.push("publicId");
  const updated =
    (await assetRepository.update(userId, id, { set, unset })) ||
    fail(404, "File not found");
  return view(updated, true, true, true);
}

export async function dismissFlag(userId, id) {
  await owned(userId, id);
  const updated =
    (await assetRepository.update(userId, id, {
      set: { "ai.flagged": false, "ai.flagDismissedAt": new Date() },
    })) || fail(404, "File not found");
  return view(updated, true, true, true);
}

export const owned = async (userId, id) =>
  (await assetRepository.findOwnedReady(userId, id)) ||
  fail(404, "File not found");
