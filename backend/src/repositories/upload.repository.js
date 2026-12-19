import { cache, tags } from '../services/cache.service.js';
import { fromDoc, plain } from '../utils/repositoryHelpers.js';
import UploadReservation from '../models/UploadReservation.js';

const drop = userId => cache.invalidate(tags.userUploads(userId));

async function create(data) {
    const r = fromDoc(await UploadReservation.create(data));
    drop(r.userId);
    return r;
  }

async function createMany(userId, items) {
    const docs = (await UploadReservation.insertMany(items)).map(fromDoc);
    drop(userId);
    return docs;
  }

async function deleteMany(userId, ids) {
    await UploadReservation.deleteMany({ _id: { $in: ids } });
    drop(userId);
  }

async function deleteById(userId, id) {
    await UploadReservation.deleteOne({ _id: id });
    drop(userId);
  }

const findPending = async (userId, id) => plain(await UploadReservation.findOne({ _id: id, userId, state: 'pending' }).lean());

/** pending -> processing, once. Returns the reservation, or null if someone else already claimed it. */
const claim = async (userId, id) => plain(await UploadReservation.findOneAndUpdate({ _id: id, userId, state: 'pending' }, { state: 'processing' }).lean());

const revertToPending = (id) => UploadReservation.updateOne({ _id: id }, { state: 'pending' });

async function markDone(userId, id, purgeAt) {
    await UploadReservation.updateOne({ _id: id }, { state: 'done', purgeAt });
    drop(userId);
  }

/**
   * Takes one abandoned reservation (never completed, or stuck mid-completion) and marks it done.
   * Returns it, or null when none are left. Call in a loop.
   */
async function claimAbandoned({ pendingBefore, processingBefore, purgeAt }) {
    const update = { state: 'done', purgeAt };
    const r = plain(await UploadReservation.findOneAndUpdate({ state: 'pending', expiresAt: { $lt: pendingBefore } }, update).lean())
      || plain(await UploadReservation.findOneAndUpdate({ state: 'processing', expiresAt: { $lt: processingBefore } }, update).lean());
    if (r) drop(r.userId);
    return r;
  }

const findPurgeable = async limit => plain(await UploadReservation.find({ state: 'done', purgeAt: { $lt: new Date() } }).limit(limit).lean());

const TTL = 30_000;
const GLOBAL_TTL = 10_000;

const held = userId => ({ ...(userId && { userId }), state: { $ne: 'done' } });

/** Bytes promised to unfinished uploads: one user (exact) or everyone (may be up to 10 s old). */
async function heldBytes(userId) {
    const r = await cache.wrap(`uploads:held:${userId || 'all'}`, userId ? { ttl: TTL, tags: [tags.userUploads(userId)] } : { ttl: GLOBAL_TTL },
      async () => ({ n: (await UploadReservation.aggregate([{ $match: held(userId) }, { $group: { _id: null, n: { $sum: '$size' } } }]))[0]?.n || 0 }));
    return r.n;
  }

export const uploadRepository = {
  create,
  createMany,
  deleteMany,
  deleteById,
  findPending,
  claim,
  revertToPending,
  markDone,
  claimAbandoned,
  findPurgeable,
  heldBytes,
};
