import { ENCODERS } from './shared.js';
import { PermanentError } from '../../../errors.js';
import sharp from 'sharp';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../../../presets.js';

/**
 * Creates the named image outputs from one source image. The eager upload pass calls it with the micro/thumb sizes
 * only; the conversion workers call it for the heavier sizes.
 * - micro: 64x64 square cover crop (for tiny square blocks)
 * - thumb: 320px longest side (fit inside, no upscaling)
 * - any other size: longest side fit inside, no upscaling
 */
export async function generateImageVariants(input, outputs, { ext, sizes }) {
  const encode = ENCODERS[ext];
  if (!encode) throw new PermanentError('This image type cannot be resized');
  const probe = sharp(input, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: 'error', animated: false }).timeout({ seconds: IMAGE_TIMEOUT_S });
  let meta;
  try { meta = await probe.metadata(); } catch { throw new PermanentError('This image could not be read'); }
  if ((meta.pages || 1) > 1) throw new PermanentError('Animated images cannot be resized');

  for (const [name, size] of Object.entries(sizes)) {
    const pipeline = sharp(input, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: 'error', animated: false })
      .timeout({ seconds: IMAGE_TIMEOUT_S })
      .rotate()
      .resize(name === 'micro'
        ? { width: size, height: size, fit: 'cover', position: 'centre' }
        : { width: size, height: size, fit: 'inside', withoutEnlargement: true });
    await encode(pipeline).toFile(outputs[name]);
  }
}
