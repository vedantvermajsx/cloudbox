import sharp from 'sharp';
import './shared.js'; // sharp settings
import { PermanentError } from '../../../errors.js';
import { IMAGE_MAX_PIXELS, IMAGE_TIMEOUT_S, imageQuality } from '../../../presets.js';

const POSITIONS = { center: 'centre', north: 'north', south: 'south', east: 'east', west: 'west', north_east: 'northeast', north_west: 'northwest', south_east: 'southeast', south_west: 'southwest' };
const hex = c => `#${c}`;

/**
 * On-demand image delivery: orient, rotate, resize/crop, effects, re-encode.
 * opts: { w, h, c: limit|fit|scale|fill|pad, g, q, format: jpg|png|webp|avif, a, b, e: {grayscale, blur, sharpen} }
 * Metadata (GPS and so on) is dropped. Throws PermanentError for files that will never work.
 */
export async function transformImage(input, output, opts) {
  const base = () => sharp(input, { limitInputPixels: IMAGE_MAX_PIXELS, failOn: 'error', animated: false }).timeout({ seconds: IMAGE_TIMEOUT_S });
  let meta;
  try { meta = await base().metadata(); } catch { throw new PermanentError('This image could not be read'); }
  if ((meta.pages || 1) > 1) throw new PermanentError('Animated images cannot be transformed');
  if (!meta.width || !meta.height) throw new PermanentError('This image could not be read');

  const { w, h, c = 'limit', format } = opts;
  const jpg = format === 'jpg';
  const background = jpg ? hex(opts.b && opts.b !== 'transparent' ? opts.b : 'ffffff') : opts.b && opts.b !== 'transparent' ? hex(opts.b) : { r: 0, g: 0, b: 0, alpha: 0 };

  let p = base().autoOrient();
  if (opts.a) p = p.rotate(opts.a, { background });
  if (w || h) {
    const gravity = opts.g === 'auto' ? sharp.strategy.attention : POSITIONS[opts.g] ?? 'centre';
    p = p.resize(
      c === 'fill' ? { width: w, height: h, fit: 'cover', position: gravity }
        : c === 'pad' ? { width: w, height: h, fit: 'contain', background }
          : c === 'scale' ? { width: w, height: h, fit: w && h ? 'fill' : 'inside' }
            : { width: w, height: h, fit: 'inside', withoutEnlargement: c === 'limit' });
  }
  if (opts.e?.grayscale) p = p.grayscale();
  if (opts.e?.blur) p = p.blur(Math.max(0.3, opts.e.blur / 10));
  if (opts.e?.sharpen) p = p.sharpen({ sigma: 0.5 + opts.e.sharpen / 100 });
  if (jpg) p = p.flatten({ background });

  const q = imageQuality(format, opts.q);
  p = format === 'jpg' ? p.jpeg({ quality: q, mozjpeg: true })
    : format === 'webp' ? p.webp({ quality: q })
      : format === 'avif' ? p.avif({ quality: q, effort: 4 })
        : p.png({ compressionLevel: 9 });
  try {
    await p.toFile(output);
  } catch (e) {
    if (/pixel|corrupt|unsupported|premature|invalid|bad/i.test(e.message)) throw new PermanentError('This image could not be processed');
    throw e;
  }
}
