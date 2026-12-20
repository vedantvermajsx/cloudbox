import { randomUUID } from 'node:crypto';
import { typeOf } from '../../constants/fileTypes.js';
import { DAILY_BYTES, UPLOAD_TTL } from '../../constants/limits.js';
import { fail, str } from '../../errors/AppError.js';
import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../storage/filebase.adapter.js';
import { reserve, settle } from '../quota.service.js';
import { init } from './init.js';

export async function initBatch(userId, files) {
  if (!Array.isArray(files) || !files.length || files.length > 20) {
    fail(400, 'Send between 1 and 20 files');
  }

  const results = new Array(files.length);
  const validFiles = [];

  files.forEach((file, index) => {
    try {
      const name = str(file?.name, 'filename', 255);
      if (!typeOf(name)) fail(415, 'Unsupported file type');
      if (!Number.isSafeInteger(file.size) || file.size < 1 || file.size > DAILY_BYTES) {
        fail(413, 'Files must be between 1 byte and 100 MB');
      }
      validFiles.push({ index, name, size: file.size });
    } catch (error) {
      results[index] = { error: error.message };
    }
  });

  if (!validFiles.length) return results;

  const totalBytes = validFiles.reduce((sum, file) => sum + file.size, 0);
  let day;
  try {
    day = await reserve(userId, totalBytes);
  } catch {
    for (const file of validFiles) {
      try {
        results[file.index] = await init(userId, files[file.index]);
      } catch (error) {
        results[file.index] = { error: error.status ? error.message : 'Could not start upload' };
      }
    }
    return results;
  }

  let reservations = [];
  try {
    const expiresAt = new Date(Date.now() + UPLOAD_TTL * 1000);
    reservations = await uploadRepository.createMany(
      userId,
      validFiles.map((file) => ({
        userId,
        key: `uploads/${userId}/${randomUUID()}`,
        name: file.name,
        size: file.size,
        day,
        expiresAt,
      })),
    );
    await Promise.all(
      reservations.map(async (reservation, idx) => {
        results[validFiles[idx].index] = {
          uploadId: reservation.id,
          url: await storage.generateUploadUrl(reservation.key, reservation.size),
        };
      }),
    );
  } catch (error) {
    await uploadRepository.deleteMany(userId, reservations.map((doc) => doc.id)).catch(() => {});
    await settle({ userId, day, size: totalBytes }, false);
    throw error;
  }

  return results;
}
