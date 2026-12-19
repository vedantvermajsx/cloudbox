import { cache, tags } from '../services/cache.service.js';
import { fromDoc, newObjectId, plain, objectId } from '../utils/repositoryHelpers.js';
import ProcessingJob from '../models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../constants/statuses.js';

const drop = userId => cache.invalidate(tags.userJobs(userId));

/** Creates the job with its output id fixed up front, so a retry never produces a second copy. */
async function create(data) {
    const job = fromDoc(await ProcessingJob.create({ ...data, outputAssetId: data.outputAssetId ?? newObjectId() }));
    drop(job.userId);
    return job;
  }

const findOwned = async (userId, id) => plain(await ProcessingJob.findOne({ _id: id, userId }).lean());

const TTL = 30_000;
const GLOBAL_TTL = 10_000;

/** The most recent jobs, newest first. Cached. */
const listRecent = (userId, limit = 50) => cache.wrap(`jobs:list:${userId}:${limit}`, { ttl: TTL, tags: [tags.userJobs(userId)] },
    async () => plain(await ProcessingJob.find({ userId }).sort({ createdAt: -1 }).limit(limit).lean()));

const findActive = async ({ userId, assetId, resolution }) =>
    plain(await ProcessingJob.findOne({ userId, assetId, resolution, status: { $in: ACTIVE_JOB_STATUSES } }).lean());

const countActive = userId => ProcessingJob.countDocuments({ userId, status: { $in: ACTIVE_JOB_STATUSES } });

/** Oldest unfinished jobs across all users. Startup recovery only. */
const findActiveOldest = async limit => plain(await ProcessingJob.find({ status: { $in: ACTIVE_JOB_STATUSES } }).sort({ createdAt: 1 }).limit(limit).lean());

/** queued -> running and counts the attempt. Returns the job, or null if it is already finished. */
async function start(id, fields) {
    const job = plain(await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } }, { ...fields, $inc: { attempts: 1 } }, { new: true }).lean());
    if (job) drop(job.userId);
    return job;
  }

/** Finishes an unfinished job. Returns it as it was (with reservedBytes and day), or null if it was already finished. */
async function closeActive(id, set, unset = []) {
    const ops = { $set: set, ...(unset.length && { $unset: Object.fromEntries(unset.map(k => [k, 1])) }) };
    const job = plain(await ProcessingJob.findOneAndUpdate({ _id: id, status: { $in: ACTIVE_JOB_STATUSES } }, ops).lean());
    if (job) drop(job.userId);
    return job;
  }

async function setProgress(userId, id, progress) {
    await ProcessingJob.updateOne({ _id: id }, { progress });
    drop(userId);
  }

async function requeue(userId, id, fields) {
    await ProcessingJob.updateOne({ _id: id }, fields);
    drop(userId);
  }

/** Bytes held by unfinished jobs: one user (exact) or everyone (may be up to 10 s old). */
async function reservedBytes({ userId, excludeId } = {}) {
    const match = { status: { $in: ACTIVE_JOB_STATUSES }, ...(userId && { userId }), ...(excludeId && { _id: { $ne: objectId(excludeId) } }) };
    const r = await cache.wrap(`jobs:held:${userId || 'all'}:${excludeId || ''}`, userId ? { ttl: TTL, tags: [tags.userJobs(userId)] } : { ttl: GLOBAL_TTL },
      async () => ({ n: (await ProcessingJob.aggregate([{ $match: match }, { $group: { _id: null, n: { $sum: '$reservedBytes' } } }]))[0]?.n || 0 }));
    return r.n;
  }

export const processingJobRepository = {
  create,
  findOwned,
  listRecent,
  findActive,
  countActive,
  findActiveOldest,
  start,
  closeActive,
  setProgress,
  requeue,
  reservedBytes,
};
