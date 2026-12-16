import { str, fail } from '../../../../shared/errors/AppError.js';
import { typeOf } from '../../../../shared/constants/fileTypes.js';
import { DAILY_BYTES, UPLOAD_TTL } from '../../../../shared/constants/limits.js';
import { reserve } from '../../../quotas/services/quota.service.js';
import { randomUUID } from 'node:crypto';
import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';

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
