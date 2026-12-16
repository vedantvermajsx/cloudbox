import { ENCODERS } from './shared.js';
import { PermanentError } from '../../../errors.js';
import sharp from 'sharp';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../../../presets.js';

/** Shrinks so the longest side is `longestSide` px. Never enlarges. Applies EXIF rotation, drops metadata (GPS etc.). */
export async function resizeImage(input, output, { longestSide, ext }) {
  const encode = ENCODERS[ext];
  if (!encode) throw new PermanentError('This image type cannot be resized');
  const image = sharp(input, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: 'error', animated: false }).timeout({ seconds: IMAGE_TIMEOUT_S });
  let meta;
  try { meta = await image.metadata(); } catch { throw new PermanentError('This image could not be read'); }
  if ((meta.pages || 1) > 1) throw new PermanentError('Animated images cannot be resized');
  const longest = Math.max(meta.width || 0, meta.height || 0);
  if (!longest) throw new PermanentError('This image could not be read');
  if (longest <= longestSide) throw new PermanentError(`This image is already ${longest}px or smaller`);
  try {
    await encode(image.rotate().resize({ width: longestSide, height: longestSide, fit: 'inside', withoutEnlargement: true })).toFile(output);
  } catch (e) {
    // pixel-limit and decode errors will not improve on retry
    if (/pixel|corrupt|unsupported|premature|invalid|bad/i.test(e.message)) throw new PermanentError('This image could not be processed');
    throw e;
  }
}
