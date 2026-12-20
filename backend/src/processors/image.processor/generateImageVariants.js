import sharp from 'sharp';
import { PermanentError } from '../../errors/PermanentError.js';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S } from '../../utils/presets.js';
import { IMAGE_ENCODERS } from './encoders.js';

export async function generateImageVariants(input, outputs, { ext, sizes }) {
  const encode = IMAGE_ENCODERS[ext];
  if (!encode) throw new PermanentError('This image type cannot be resized');

  const probe = sharp(input, {
    limitInputPixels: IMAGE_MAX_PIXELS,
    failOn: 'error',
    animated: false,
  }).timeout({ seconds: IMAGE_TIMEOUT_S });

  let metadata;
  try {
    metadata = await probe.metadata();
  } catch {
    throw new PermanentError('This image could not be read');
  }

  if ((metadata.pages || 1) > 1) throw new PermanentError('Animated images cannot be resized');

  for (const [name, size] of Object.entries(sizes)) {
    const resizeOptions =
      name === 'micro'
        ? { width: size, height: size, fit: 'cover', position: 'centre' }
        : { width: size, height: size, fit: 'inside', withoutEnlargement: true };

    const pipeline = sharp(input, {
      limitInputPixels: IMAGE_MAX_PIXELS,
      failOn: 'error',
      animated: false,
    })
      .timeout({ seconds: IMAGE_TIMEOUT_S })
      .rotate()
      .resize(resizeOptions);

    await encode(pipeline).toFile(outputs[name]);
  }
}
