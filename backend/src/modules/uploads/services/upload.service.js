import { randomUUID } from "node:crypto";
import { Types } from "mongoose";
import UploadReservation from "../models/UploadReservation.js";
import Asset from "../../assets/models/Asset.js";
import * as storage from "../../storage/adapters/filebase.adapter.js";
import { reserve, settle } from "../../quotas/services/quota.service.js";
import { typeOf, extensionOf } from "../../../shared/constants/fileTypes.js";
import { queueImageVariants } from "../../queue/jobs/processAsset.job.js";
import { supports } from "../../processing/presets.js";
import {
  DAILY_BYTES,
  UPLOAD_TTL,
  UPLOAD_CLEANUP_GRACE_MS as GRACE,
} from "../../../shared/constants/limits.js";
import { fail, str } from "../../../shared/errors/AppError.js";
export async function init(userId, body) {
  const name = str(body.name, "filename", 255),
    { size } = body;
  if (!typeOf(name)) fail(415, "Unsupported file type");
  if (!Number.isSafeInteger(size) || size < 1 || size > DAILY_BYTES)
    fail(413, "Files must be between 1 byte and 100 MB");
  const day = await reserve(userId, size),
    key = `uploads/${userId}/${randomUUID()}`;
  const r = await UploadReservation.create({
    userId,
    key,
    name,
    size,
    day,
    expiresAt: new Date(Date.now() + UPLOAD_TTL * 1000),
  });
  return { uploadId: r.id, url: await storage.generateUploadUrl(key, size) };
}
export async function complete(userId, id) {
  // claiming the reservation makes completion happen only once
  const r = await UploadReservation.findOneAndUpdate(
    { _id: id, userId, state: "pending" },
    { state: "processing" },
  );
  if (!r) fail(404, "Upload session not found or expired");
  const [category, mimeType, matches] = typeOf(r.name),
    assetId = new Types.ObjectId();
  const objectKey = `users/${userId}/assets/${assetId}`;
  try {
    const meta = await storage.getObjectMetadata(r.key);
    if (meta.ContentLength !== r.size)
      fail(400, "Uploaded size does not match");
    // copy first: the upload URL can still overwrite the temporary key, never the final one
    await storage.copyObject(r.key, objectKey);
    if (
      (await storage.getObjectMetadata(objectKey)).ContentLength !== r.size ||
      !matches(await storage.readHead(objectKey))
    )
      fail(415, "File content does not match its extension");
    const ext = extensionOf(r.name);
    await Asset.create({
      _id: assetId,
      ownerId: userId,
      originalName: r.name,
      objectKey,
      mimeType,
      category,
      extension: ext,
      size: r.size,
      checksum: meta.ETag,
    });
    await settle(r, true);
    if ((category === "image" || category === "video") && supports(category, ext)) {
      try {
        queueImageVariants(assetId.toString());
      } catch (e) {
        console.error("Variant queue:", e.message);
      }
    }
  } catch (e) {
    // back to pending: the URL is still live, so sweep() releases the space after it expires
    await Promise.allSettled([
      r.updateOne({ state: "pending" }),
      storage.deleteObject(objectKey),
    ]);
    throw e;
  } finally {
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
  }
  // outside the try: a failure here must not remove the saved file
  await r.updateOne({
    state: "done",
    purgeAt: new Date(r.expiresAt.getTime() + GRACE),
  });
  return assetId.toString();
}
// The presigned URL stays usable until it expires, so the reserved space stays counted until then.
// sweep() releases it afterwards.
export async function cancel(userId, id) {
  const r = await UploadReservation.findOne({
    _id: id,
    userId,
    state: "pending",
  });
  if (r)
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
}
/** Releases abandoned reservations, removes reused uploads and retries unfinished deletions. */
export async function sweep() {
  const now = Date.now();
  // never completed, or interrupted by a crash half-way through completing
  for (const filter of [
    { state: "pending", expiresAt: { $lt: new Date(now) } },
    { state: "processing", expiresAt: { $lt: new Date(now - GRACE) } },
  ]) {
    let r;
    while (
      (r = await UploadReservation.findOneAndUpdate(filter, {
        state: "done",
        purgeAt: new Date(now + GRACE),
      }))
    )
      await settle(r, false);
  }
  for (const r of await UploadReservation.find({
    state: "done",
    purgeAt: { $lt: new Date() },
  }).limit(200))
    await storage
      .deleteObject(r.key)
      .then(() => r.deleteOne())
      .catch((e) => console.error(e.message));
  for (const a of await Asset.find({ status: "deleting" }).limit(100)) {
    const keys = [
      a.objectKey,
      ...Object.values(a.variants || {}).filter(
        (k) => typeof k === "string" && k,
      ),
    ];
    await Promise.all(keys.map((k) => storage.deleteObject(k)))
      .then(() => a.deleteOne())
      .catch((e) => console.error(e.message));
  }
}
