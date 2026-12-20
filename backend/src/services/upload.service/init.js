import { randomUUID } from 'node:crypto';
import { typeOf } from '../../constants/fileTypes.js';
import { DAILY_BYTES, UPLOAD_TTL } from '../../constants/limits.js';
import { fail, str } from '../../errors/AppError.js';
import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../storage/filebase.adapter.js';
import { reserve } from '../quota.service.js';

export async function init(userId, body) {
  const name = str(body.name, 'filename', 255);
  const { size } = body;
  if (!typeOf(name)) fail(415, 'Unsupported file type');
  if (!Number.isSafeInteger(size) || size < 1 || size > DAILY_BYTES) {
    fail(413, 'Files must be between 1 byte and 100 MB');
  }

  const day = await reserve(userId, size);
  const objectKey = `uploads/${userId}/${randomUUID()}`;
  const reservation = await uploadRepository.create({
    userId,
    key: objectKey,
    name,
    size,
    day,
    expiresAt: new Date(Date.now() + UPLOAD_TTL * 1000),
  });

  return {
    uploadId: reservation.id,
    url: await storage.generateUploadUrl(objectKey, size),
  };
}
