import Asset, { newPublicId } from "../models/Asset.js";
import {
  newObjectId,
  plain,
  escapeRegex,
  fromDoc,
} from "../utils/repositoryHelpers.js";
import { tags, cache } from "../services/cache.service.js";

const TTL = 30_000;
const GLOBAL_TTL = 10_000;
const SORTS = {
  date: { createdAt: -1 },
  name: { originalName: 1 },
  size: { size: -1 },
};

const mine = (ownerId) => [tags.userAssets(ownerId)];

/** A ready file owned by ownerId, or null. */
const findOwnedReady = (ownerId, id) =>
  cache.wrap(
    `asset:${ownerId}:${id}`,
    { ttl: TTL, tags: mine(ownerId) },
    async () =>
      plain(await Asset.findOne({ _id: id, ownerId, status: "ready" }).lean()),
  );

/** A ready file by id alone (shared links, converter). */
const findReadyById = (id) =>
  cache.wrap(
    `asset:ready:${id}`,
    { ttl: TTL, tags: (a) => mine(a.ownerId) },
    async () => plain(await Asset.findOne({ _id: id, status: "ready" }).lean()),
  );

/**
 * The owner's ready files for a list of ids. Used by meaning search, where the AI worker returns ranked
 * object ids and only the matching documents are hydrated (never the whole collection).
 */
async function findByIds(ownerId, ids) {
  if (!ids.length) return [];
  return plain(
    await Asset.find({
      _id: { $in: ids },
      ownerId,
      status: "ready",
      sourceId: { $exists: false },
    }).lean(),
  );
}

/** A public file by its random public id. */
const findPublicByPublicId = (publicId) =>
  cache.wrap(
    `asset:public:${publicId}`,
    { ttl: TTL, tags: (a) => mine(a.ownerId) },
    async () =>
      plain(
        await Asset.findOne({
          publicId,
          visibility: "public",
          status: "ready",
        }).lean(),
      ),
  );

/** Ready converted copies of a source file. */
async function findReadyVariants(ownerId, sourceId) {
  return cache.wrap(
    `asset:variants:${ownerId}:${sourceId}`,
    { ttl: TTL, tags: mine(ownerId) },
    async () => plain(await Asset.find({ sourceId, status: "ready" }).lean()),
  );
}

/** Ready image/video files that never got a micro variant (a restart lost their job). Runs at startup. */
const findMissingVariants = () =>
  Asset.find({
    status: "ready",
    category: { $in: ["image", "video"] },
    "variants.micro": { $exists: false },
  })
    .select("_id ownerId category extension")
    .lean();

/** One page of the owner's top-level ready files: { items, total }. */
function findPage(ownerId, { search, category, sort, page, per, flagged }) {
  const filter = { ownerId, status: "ready", sourceId: { $exists: false } };
  if (search)
    filter.originalName = { $regex: escapeRegex(search), $options: "i" };
  if (category) filter.category = category;
  if (flagged) filter["ai.flagged"] = true;
  const order = Object.hasOwn(SORTS, sort) ? sort : "date";
  return cache.wrap(
    `assets:page:${ownerId}:${JSON.stringify([search, category, order, page, per, !!flagged])}`,
    { ttl: TTL, tags: mine(ownerId) },
    async () => {
      const [items, total] = await Promise.all([
        Asset.find(filter)
          .sort(SORTS[order])
          .skip((page - 1) * per)
          .limit(per)
          .lean(),
        Asset.countDocuments(filter),
      ]);
      return { items: plain(items), total };
    },
  );
}

/** Every row derived from a source, in any state (used when deleting). Not cached. */
const findChildren = async (sourceId) =>
  plain(await Asset.find({ sourceId }).lean());

/** Rows whose removal was started but not finished. Used by the sweeper. */
const findDeleting = async (limit) =>
  plain(await Asset.find({ status: "deleting" }).limit(limit).lean());

const exists = async (id) => Boolean(await Asset.exists({ _id: id }));

const existsVariant = async (sourceId, variant) =>
  Boolean(
    await Asset.exists({
      sourceId: String(sourceId),
      variant,
      status: "ready",
    }),
  );

/** Names for a set of the owner's files: [{ id, originalName }]. */
const findNames = async (ownerId, ids) =>
  plain(
    await Asset.find({ _id: { $in: ids }, ownerId })
      .select("originalName")
      .lean(),
  );

/** [{ category, bytes, count }] for one owner. */
const usageByCategory = (ownerId) =>
  cache.wrap(
    `assets:usage:${ownerId}`,
    { ttl: TTL, tags: mine(ownerId) },
    async () =>
      (
        await Asset.aggregate([
          { $match: { ownerId } },
          {
            $group: {
              _id: "$category",
              bytes: { $sum: "$size" },
              n: { $sum: 1 },
            },
          },
        ])
      ).map((g) => ({ category: g._id, bytes: g.bytes, count: g.n })),
  );

const sum = (field) => [{ $group: { _id: null, n: { $sum: field } } }];

/** Stored bytes for one owner (exact), or for everyone when ownerId is omitted (may be up to 10 s old). */
async function totalSize(ownerId) {
  const run = async () =>
    (
      await Asset.aggregate([
        ...(ownerId ? [{ $match: { ownerId } }] : []),
        ...sum("$size"),
      ])
    )[0]?.n || 0;
  // 0 is a real answer here, so wrap it in an object (wrap never stores null/undefined)
  const r = await cache.wrap(
    `assets:size:${ownerId || "all"}`,
    ownerId ? { ttl: TTL, tags: mine(ownerId) } : { ttl: GLOBAL_TTL },
    async () => ({ n: await run() }),
  );
  return r.n;
}

const drop = (ownerId) => cache.invalidate(tags.userAssets(ownerId));

async function create(data) {
  const doc = fromDoc(await Asset.create(data));
  drop(doc.ownerId);
  return doc;
}

/** Rename / visibility. `set` and `unset` (field names) are applied together. Returns the updated file or null. */
async function update(ownerId, id, { set = {}, unset = [] }) {
  const ops = {
    ...(Object.keys(set).length && { $set: set }),
    ...(unset.length && {
      $unset: Object.fromEntries(unset.map((k) => [k, 1])),
    }),
  };
  const doc = plain(
    await Asset.findOneAndUpdate({ _id: id, ownerId, status: "ready" }, ops, {
      new: true,
    }).lean(),
  );
  drop(ownerId);
  return doc;
}

/** Stores one auto-generated variant key (micro or thumb) on the file. False if the file vanished meanwhile. */
async function setVariantKey(ownerId, id, name, key) {
  const r = await Asset.updateOne(
    { _id: id, status: "ready" },
    { $set: { [`variants.${name}`]: key } },
  );
  drop(ownerId);
  return r.matchedCount > 0;
}

/** Adds (or replaces) one auto-generated quality on the file, keyed by its label so a re-run stays idempotent. */
async function addQuality(ownerId, id, quality) {
  await Asset.updateOne(
    { _id: id, status: "ready" },
    { $pull: { qualities: { label: quality.label } } },
  );
  const r = await Asset.updateOne(
    { _id: id, status: "ready" },
    { $push: { qualities: quality } },
  );
  drop(ownerId);
  return r.matchedCount > 0;
}

async function markDeleting(ownerId, ids) {
  await Asset.updateMany({ _id: { $in: ids } }, { status: "deleting" });
  drop(ownerId);
}

async function deleteMany(ownerId, ids) {
  await Asset.deleteMany({ _id: { $in: ids } });
  drop(ownerId);
}

/** Gives files published before random public ids existed one. Runs at startup. */
async function assignMissingPublicIds() {
  for (const a of await Asset.find({ visibility: "public", publicId: null })
    .select("ownerId")
    .lean()) {
    await Asset.updateOne({ _id: a._id }, { publicId: newPublicId() });
    drop(a.ownerId);
  }
}

export const assetRepository = {
  newId: newObjectId,
  findOwnedReady,
  findReadyById,
  findByIds,
  findPublicByPublicId,
  findReadyVariants,
  findMissingVariants,
  findPage,
  findChildren,
  findDeleting,
  exists,
  existsVariant,
  findNames,
  usageByCategory,
  totalSize,
  create,
  update,
  setVariantKey,
  addQuality,
  markDeleting,
  deleteMany,
  assignMissingPublicIds,
};
export { newPublicId };
