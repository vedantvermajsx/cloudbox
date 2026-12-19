import { randomUUID } from 'node:crypto';
import { str, fail } from '../errors/AppError.js';
import { typeOf, extensionOf } from '../constants/fileTypes.js';
import { DAILY_BYTES, UPLOAD_TTL, UPLOAD_CLEANUP_GRACE_MS as GRACE } from '../constants/limits.js';
import { reserve, settle } from './quota.service.js';
import { uploadRepository } from '../repositories/upload.repository.js';
import * as storage from '../storage/filebase.adapter.js';
import { assetRepository } from '../repositories/asset.repository.js';
import { view } from './asset.service.js';
import { supports } from '../utils/presets.js';
import { queueVariants } from '../queue/processAsset.job.js';
import { queueSettings } from './processing.service.js';

export async function init(userId, body) {
  const name = str(body.name, "filename", 255),
    { size } = body;
  if (!typeOf(name)) fail(415, "Unsupported file type");
  if (!Number.isSafeInteger(size) || size < 1 || size > DAILY_BYTES)
    fail(413, "Files must be between 1 byte and 100 MB");
  const day = await reserve(userId, size),
    key = `uploads/${userId}/${randomUUID()}`;
  const r = await uploadRepository.create({
    userId,
    key,
    name,
    size,
    day,
    expiresAt: new Date(Date.now() + UPLOAD_TTL * 1000),
  });
  return { uploadId: r.id, url: await storage.generateUploadUrl(key, size) };
}

/** One round trip for up to 20 files; each file succeeds or fails on its own. */
export async function initBatch(userId, files) {
  if (!Array.isArray(files) || !files.length || files.length > 20)
    fail(400, "Send between 1 and 20 files");
  const out = new Array(files.length),
    ok = [];
  files.forEach((f, i) => {
    try {
      const name = str(f?.name, "filename", 255);
      if (!typeOf(name)) fail(415, "Unsupported file type");
      if (!Number.isSafeInteger(f.size) || f.size < 1 || f.size > DAILY_BYTES)
        fail(413, "Files must be between 1 byte and 100 MB");
      ok.push({ i, name, size: f.size });
    } catch (e) {
      out[i] = { error: e.message };
    }
  });
  if (ok.length) {
    const total = ok.reduce((n, f) => n + f.size, 0);
    let day;
    try {
      day = await reserve(userId, total); // fast path: one quota check and one reservation for the whole group
    } catch {
      // something doesn't fit: decide file by file so the others can still go through
      for (const f of ok)
        try {
          out[f.i] = await init(userId, files[f.i]);
        } catch (e) {
          out[f.i] = { error: e.status ? e.message : "Could not start upload" };
        }
      return out;
    }
    let docs = [];
    try {
      const expiresAt = new Date(Date.now() + UPLOAD_TTL * 1000);
      docs = await uploadRepository.createMany(
        userId,
        ok.map((f) => ({
          userId,
          key: `uploads/${userId}/${randomUUID()}`,
          name: f.name,
          size: f.size,
          day,
          expiresAt,
        })),
      );
      await Promise.all(
        docs.map(async (d, n) => {
          out[ok[n].i] = {
            uploadId: d.id,
            url: await storage.generateUploadUrl(d.key, d.size),
          };
        }),
      );
    } catch (e) {
      await uploadRepository.deleteMany(userId, docs.map((d) => d.id)).catch(() => {});
      await settle({ userId, day, size: total }, false); // give the space back
      throw e;
    }
  }
  return out;
}

export async function complete(userId, id) {
  // claiming the reservation makes completion happen only once
  const r = await uploadRepository.claim(userId, id);
  if (!r) fail(404, "Upload session not found or expired");
  const [category, mimeType, matches] = typeOf(r.name),
    assetId = assetRepository.newId();
  const objectKey = `users/${userId}/assets/${assetId}`;
  let asset;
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
    // SHA-256 of the stored bytes, streamed while reading the object. Stored for exact-duplicate
    // detection (per owner, hashes only). Safety/content analysis is NOT triggered here: the detector_rag
    // worker watches MongoDB for assets that still need it, so the API stays decoupled from the models.
    const contentHash = await storage.hashObject(objectKey);
    const ext = extensionOf(r.name);
    asset = await assetRepository.create({
      _id: assetId,
      ownerId: userId,
      originalName: r.name,
      objectKey,
      mimeType,
      category,
      extension: ext,
      size: r.size,
      checksum: meta.ETag,
      contentHash,
    });
    await settle(r, true);
    if ((category === "image" || category === "video") && supports(category, ext)) {
      try {
        queueVariants(assetId.toString());
      } catch (e) {
        console.error("Variant queue:", e.message);
      }
      // only micro/thumb are built eagerly; the sizes picked in Settings go to the conversion workers
      queueSettings(userId, { _id: assetId, category, extension: ext, size: r.size, originalName: r.name })
        .catch((e) => console.error("Preset jobs:", e.message));
    }
  } catch (e) {
    // back to pending: the URL is still live, so sweep() releases the space after it expires
    await Promise.allSettled([
      uploadRepository.revertToPending(r.id),
      storage.deleteObject(objectKey),
    ]);
    throw e;
  } finally {
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
  }
  // outside the try: a failure here must not remove the saved file
  await uploadRepository.markDone(userId, r.id, new Date(r.expiresAt.getTime() + GRACE));
  // hand back the saved file so the client can show it without waiting for the micro/thumbnail build
  // (no quality views: the conversions do not exist yet)
  return view(asset, true, false, false);
}

export async function completeBatch(userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 20)
    fail(400, "Send between 1 and 20 uploads");
  return Promise.all(
    ids.map((id) =>
      complete(userId, String(id)).then(
        (asset) => ({ uploadId: id, asset }),
        (e) => ({ uploadId: id, error: e.status ? e.message : "Could not finish upload" }),
      ),
    ),
  );
}

// The presigned URL stays usable until it expires, so the reserved space stays counted until then.
// sweep() releases it afterwards.
export async function cancel(userId, id) {
  const r = await uploadRepository.findPending(userId, id);
  if (r)
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
}

/** Releases abandoned reservations, removes reused uploads and retries unfinished deletions. */
export async function sweep() {
  const now = Date.now();
  // never completed, or interrupted by a crash half-way through completing
  let r;
  while (
    (r = await uploadRepository.claimAbandoned({
      pendingBefore: new Date(now),
      processingBefore: new Date(now - GRACE),
      purgeAt: new Date(now + GRACE),
    }))
  )
    await settle(r, false);
  for (const r of await uploadRepository.findPurgeable(200))
    await storage
      .deleteObject(r.key)
      .then(() => uploadRepository.deleteById(r.userId, r.id))
      .catch((e) => console.error(e.message));
  for (const a of await assetRepository.findDeleting(100)) {
    const keys = [
      a.objectKey,
      ...Object.values(a.variants || {}).filter(
        (k) => typeof k === "string" && k,
      ),
    ];
    await Promise.all([...keys.map((k) => storage.deleteObject(k)), storage.deleteByPrefix(`derived/${a._id}/`)])
      .then(() => assetRepository.deleteMany(a.ownerId, [a._id]))
      .catch((e) => console.error(e.message));
  }
}
