import sharp from 'sharp';
import { PermanentError } from '../../errors/PermanentError.js';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../../utils/presets.js';
import { IMAGE_ENCODERS } from './encoders.js';

export async function resizeImage(input, output, { longestSide, ext }) {
  const encode = IMAGE_ENCODERS[ext];
  if (!encode) throw new PermanentError('This image type cannot be resized');

  const image = sharp(input, {
    limitInputPixels: IMAGE_MAX_PIXELS,
    failOn: 'error',
    animated: false,
  }).timeout({ seconds: IMAGE_TIMEOUT_S });

  let metadata;
  try {
    metadata = await image.metadata();
  } catch {
    throw new PermanentError('This image could not be read');
  }

  if ((metadata.pages || 1) > 1) throw new PermanentError('Animated images cannot be resized');
  const longest = Math.max(metadata.width || 0, metadata.height || 0);
  if (!longest) throw new PermanentError('This image could not be read');
  if (longest <= longestSide) return { reusedOriginal: true };

  try {
    const resized = image
      .rotate()
      .resize({ width: longestSide, height: longestSide, fit: 'inside', withoutEnlargement: true });
    await encode(resized).toFile(output);
    return { reusedOriginal: false };
  } catch (error) {
    if (/pixel|corrupt|unsupported|premature|invalid|bad/i.test(error.message)) {
      throw new PermanentError('This image could not be processed');
    }
    throw error;
  }
}
