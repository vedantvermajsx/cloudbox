import UsageRecord from '../models/UsageRecord.js';
import Asset from '../../assets/models/Asset.js';
import UploadReservation from '../../uploads/models/UploadReservation.js';
import ProcessingJob from '../../processing/models/ProcessingJob.js';
import { ACTIVE_JOB_STATUSES } from '../../../shared/constants/statuses.js';
import { DAILY_BYTES, GLOBAL_STORAGE_BYTES, STORAGE_BYTES } from '../../../shared/constants/limits.js';
import { fail } from '../../../shared/errors/AppError.js';
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
/** Total-storage checks only (per user and global). Used by uploads and by converted copies. */
export async function ensureStorage(userId, size, { excludeJobId } = {}) {
  const jobMatch = { status: { $in: ACTIVE_JOB_STATUSES }, ...(excludeJobId && { _id: { $ne: excludeJobId } }) };
  const [[userStored], [userHeld], [userJobHeld], [globalStored], [globalHeld], [globalJobHeld]] = await Promise.all([
    Asset.aggregate([{ $match: { ownerId: userId } }, { $group: { _id: null, n: { $sum: '$size' } } }]),
    UploadReservation.aggregate([{ $match: { userId, state: { $ne: 'done' } } }, { $group: { _id: null, n: { $sum: '$size' } } }]),
    ProcessingJob.aggregate([{ $match: { userId, ...jobMatch } }, { $group: { _id: null, n: { $sum: '$reservedBytes' } } }]),
    Asset.aggregate([{ $group: { _id: null, n: { $sum: '$size' } } }]),
    UploadReservation.aggregate([{ $match: { state: { $ne: 'done' } } }, { $group: { _id: null, n: { $sum: '$size' } } }]),
    ProcessingJob.aggregate([{ $match: jobMatch }, { $group: { _id: null, n: { $sum: '$reservedBytes' } } }]),
  ]);
  if ((userStored?.n || 0) + (userHeld?.n || 0) + (userJobHeld?.n || 0) + size > STORAGE_BYTES) fail(413, 'Storage is full');
  if ((globalStored?.n || 0) + (globalHeld?.n || 0) + (globalJobHeld?.n || 0) + size > GLOBAL_STORAGE_BYTES) fail(413, 'Service storage limit reached. Try again later.');
}
export async function reserve(userId, size) {
  await ensureStorage(userId, size);
  const day = today(), _id = `${userId}:${day}`;
  await UsageRecord.updateOne({ _id }, { $setOnInsert: { used: 0, reserved: 0 } }, { upsert: true });
  // one conditional update, so concurrent uploads cannot exceed the daily limit
  const ok = await UsageRecord.findOneAndUpdate({ _id, $expr: { $lte: [{ $add: ['$used', '$reserved', size] }, DAILY_BYTES] } }, { $inc: { reserved: size } });
  if (!ok) fail(413, 'Daily upload limit of 100 MB reached');
  return day;
}
export const settle = (r, used) => UsageRecord.updateOne({ _id: `${r.userId}:${r.day}` }, { $inc: { reserved: -r.size, used: used ? r.size : 0 } });
export const settleJob = (job, actualBytes = 0) => (
  job?.reservedBytes && job.day
    ? UsageRecord.updateOne({ _id: `${job.userId}:${job.day}` }, { $inc: { reserved: -job.reservedBytes, used: actualBytes } })
    : Promise.resolve()
);
