import sharp from 'sharp';
import { PermanentError } from '../errors/PermanentError.js';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../utils/presets.js';

sharp.cache(false); // temp files are per job; do not keep decoded data around
sharp.concurrency(1);
const ENCODERS = {
  jpg: p => p.jpeg({ quality: 82, mozjpeg: true }), jpeg: p => p.jpeg({ quality: 82, mozjpeg: true }),
  png: p => p.png({ compressionLevel: 9 }), webp: p => p.webp({ quality: 80 }), avif: p => p.avif({ quality: 55, effort: 4 }),
};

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
