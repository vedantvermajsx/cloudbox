import sharp from 'sharp';
import { fail } from '../../errors/AppError.js';
import { userRepository } from '../../repositories/user.repository.js';
import { reserve, settle } from '../../services/quota.service.js';
import { userView } from '../../services/user.service.js';
import * as storage from '../../storage/filebase.adapter.js';
import { AUTO_IMAGE_VARIANTS, IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../../utils/presets.js';

const AVATAR_SIZE = AUTO_IMAGE_VARIANTS.micro; // 64px micro-only avatar
const MAX_AVATAR_BYTES = 5 * 1024 ** 2;

export async function uploadAvatar(request, response) {
  const contentType = request.headers['content-type'] || '';
  if (!contentType.startsWith('image/')) {
    fail(400, 'Only image files are allowed');
  }
  const buffer = request.body;
  if (!Buffer.isBuffer(buffer) || !buffer.length) {
    fail(400, 'Choose an image to upload');
  }
  if (buffer.length > MAX_AVATAR_BYTES) {
    fail(413, 'Image must be 5 MB or smaller');
  }

  let micro;
  try {
    micro = await sharp(buffer, {
      limitInputPixels: IMAGE_MAX_PIXELS,
      failOn: 'error',
      animated: false,
    })
      .timeout({ seconds: IMAGE_TIMEOUT_S })
      .rotate()
      .resize({ width: AVATAR_SIZE, height: AVATAR_SIZE, fit: 'cover', position: 'attention' })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    fail(400, 'This image could not be processed');
  }

  // Consume the user's storage check & daily upload limit for the uploaded image.
  const day = await reserve(request.userId, buffer.length);
  const reservation = { userId: request.userId, day, size: buffer.length };
  const key = `users/${request.userId}/avatar/micro-${Date.now()}.webp`;

  const previous = await userRepository.findProfileById(request.userId);
  let uploaded = false;
  try {
    await storage.uploadBuffer(key, micro, 'image/webp');
    uploaded = true;
    const updated = await userRepository.updateAvatar(request.userId, {
      key,
      mime: 'image/webp',
      size: micro.length,
    });
    if (!updated) fail(401, 'Sign in to continue');
    await settle(reservation, true);
    if (previous?.avatar?.key && previous.avatar.key !== key) {
      await storage.deleteObject(previous.avatar.key).catch(() => {});
    }
    response.json(await userView(updated));
  } catch (error) {
    await settle(reservation, false).catch(() => {});
    if (uploaded) await storage.deleteObject(key).catch(() => {});
    throw error;
  }
}
