import test from "node:test";
import assert from "node:assert/strict";
import Asset from "../../src/modules/assets/models/Asset.js";
import UploadReservation from "../../src/modules/uploads/models/UploadReservation.js";
import ProcessingJob from "../../src/modules/transformationService/models/ProcessingJob.js";
import UsageRecord from "../../src/modules/quotas/models/UsageRecord.js";
import { reserve, settleJob } from "../../src/modules/quotas/services/quota.service.js";
import { cache } from "../../src/modules/cache/cache.service.js";
import { GLOBAL_STORAGE_BYTES, STORAGE_BYTES } from "../../src/shared/constants/limits.js";

test('reserve enforces per-user, global, and active processing-job holds', async t => {
  const origAssetAgg = Asset.aggregate;
  const origResAgg = UploadReservation.aggregate;
  const origJobAgg = ProcessingJob.aggregate;
  const origUsageUpdate = UsageRecord.updateOne;
  const origUsageFind = UsageRecord.findOneAndUpdate;

  t.after(() => {
    Asset.aggregate = origAssetAgg;
    UploadReservation.aggregate = origResAgg;
    ProcessingJob.aggregate = origJobAgg;
    UsageRecord.updateOne = origUsageUpdate;
    UsageRecord.findOneAndUpdate = origUsageFind;
    cache.clear();
  });

  let lastSettle;
  UsageRecord.updateOne = async (filter, update) => { lastSettle = { filter, update }; return {}; };
  UsageRecord.findOneAndUpdate = async () => ({ used: 0, reserved: 1024 });

  // Per-user cap exceeded
  cache.clear();
  Asset.aggregate = async () => [{ n: STORAGE_BYTES }];
  UploadReservation.aggregate = async () => [];
  ProcessingJob.aggregate = async () => [];
  await assert.rejects(() => reserve('u1', 1024), /Storage is full/);

  // Active processing-job holds count toward the per-user cap
  cache.clear();
  Asset.aggregate = async () => [{ n: 0 }];
  ProcessingJob.aggregate = async () => [{ n: STORAGE_BYTES }];
  await assert.rejects(() => reserve('u1', 1024), /Storage is full/);

  // Global cap exceeded even though the user has plenty of room
  cache.clear();
  ProcessingJob.aggregate = async () => [];
  Asset.aggregate = async pipeline => (pipeline[0]?.$match ? [{ n: 0 }] : [{ n: GLOBAL_STORAGE_BYTES }]);
  UploadReservation.aggregate = async () => [];
  await assert.rejects(() => reserve('u1', 1024), /Service storage limit reached/);

  // Within all caps succeeds
  cache.clear();
  Asset.aggregate = async () => [{ n: 100 }];
  UploadReservation.aggregate = async () => [{ n: 50 }];
  const day = await reserve('u1', 1024);
  assert.match(day, /^\d{4}-\d{2}-\d{2}$/);

  // settleJob releases the temporary hold and records the actual output size
  await settleJob({ userId: 'u1', day, reservedBytes: 5000 }, 2400);
  assert.deepEqual(lastSettle, {
    filter: { _id: `u1:${day}` },
    update: { $inc: { reserved: -5000, used: 2400 } },
  });
});
