import { fail, str } from '../../../../shared/errors/AppError.js';
import { typeOf } from '../../../../shared/constants/fileTypes.js';
import { DAILY_BYTES, UPLOAD_TTL } from '../../../../shared/constants/limits.js';
import { reserve, settle } from '../../../quotas/services/quota.service.js';
import { init } from './init.js';
import { uploadRepository } from '../../repositories/upload.repository.js';
import { randomUUID } from 'node:crypto';
import * as storage from '../../../storage/adapters/filebase.adapter.js';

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
