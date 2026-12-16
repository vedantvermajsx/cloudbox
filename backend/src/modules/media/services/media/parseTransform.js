import { fail } from '../../../../shared/errors/AppError.js';
import { MAX_DPR, MAX_CLIP_SECONDS } from '../../constants.js';

/**
 * Reads transformation options from the URL, Cloudinary style.
 *
 *   /api/media/KEY/w_400,h_300,c_fill,g_auto,q_auto,f_auto/photo.jpg      path form (several segments are merged)
 *   /api/media/KEY/photo.webp?w=400&q=70                                 query form; the file extension picks the format
 *
 * Path options are strict (an unknown one is a 400, so typos do not silently serve the wrong thing).
 * Query options ignore unknown names, because links often carry cache-busters like ?v=3 or utm_*.
 */
const KEYS = new Set(['w', 'h', 'c', 'g', 'q', 'f', 'dpr', 'a', 'b', 'e', 'so', 'du']);
const ALIASES = { width: 'w', height: 'h', crop: 'c', gravity: 'g', quality: 'q', format: 'f', angle: 'a', background: 'b', effect: 'e', start: 'so', duration: 'du' };
const CROPS = ['limit', 'fit', 'scale', 'fill', 'pad'];
const GRAVITIES = ['auto', 'center', 'north', 'south', 'east', 'west', 'north_east', 'north_west', 'south_east', 'south_west'];
const FORMATS = ['auto', 'jpg', 'jpeg', 'png', 'webp', 'avif', 'mp4', 'webm'];
const LEVELS = ['eco', 'low', 'good', 'best'];
const COLORS = { white: 'ffffff', black: '000000', transparent: 'transparent' };

const int = (name, v, min, max) => {
  if (!/^\d{1,6}$/.test(v)) fail(400, `${name} must be a whole number`);
  const n = Number(v);
  return n < min || n > max ? fail(400, `${name} must be between ${min} and ${max}`) : n;
};
const seconds = (name, v, max) => (/^\d{1,6}(\.\d{1,3})?$/.test(v) && Number(v) <= max ? Number(v) : fail(400, `${name} must be 0-${max} seconds`));

function setOne(spec, key, v) {
  switch (key) {
    case 'w': case 'h': spec[key] = int(key, v, 1, 100_000); break; // clamped to what we deliver later
    case 'dpr': {
      if (!/^\d(\.\d)?$/.test(v) || Number(v) < 1 || Number(v) > MAX_DPR) fail(400, `dpr must be between 1 and ${MAX_DPR}`);
      spec.dpr = Number(v); break;
    }
    case 'c': spec.c = CROPS.includes(v) ? v : fail(400, `c must be one of ${CROPS.join(', ')}`); break;
    case 'g': spec.g = GRAVITIES.includes(v) ? v : fail(400, `g must be one of ${GRAVITIES.join(', ')}`); break;
    case 'f': spec.f = FORMATS.includes(v) ? (v === 'jpeg' ? 'jpg' : v) : fail(400, `f must be one of ${FORMATS.join(', ')}`); break;
    case 'q': {
      if (v === 'auto') spec.q = 'good';
      else if (/^auto:/.test(v)) spec.q = LEVELS.includes(v.slice(5)) ? v.slice(5) : fail(400, `q_auto level must be one of ${LEVELS.join(', ')}`);
      else spec.q = int('q', v, 1, 100);
      break;
    }
    case 'a': {
      if (!/^-?\d{1,4}$/.test(v) || Number(v) % 90) fail(400, 'a must be a multiple of 90');
      spec.a = ((Number(v) % 360) + 360) % 360; break;
    }
    case 'b': {
      const c = v.replace(/^rgb:/, '').toLowerCase();
      spec.b = COLORS[c] ?? (/^([0-9a-f]{3}|[0-9a-f]{6})$/.test(c) ? (c.length === 3 ? [...c].map(x => x + x).join('') : c) : fail(400, 'b must be white, black, transparent or a hex colour like b_rgb:ff8800'));
      break;
    }
    case 'e': {
      const [name, arg] = v.split(':');
      spec.e ??= {};
      if (name === 'grayscale' && arg === undefined) spec.e.grayscale = true;
      else if (name === 'blur') spec.e.blur = arg === undefined ? 100 : int('e_blur', arg, 1, 2000);
      else if (name === 'sharpen') spec.e.sharpen = arg === undefined ? 100 : int('e_sharpen', arg, 1, 400);
      else fail(400, 'e must be grayscale, blur[:1-2000] or sharpen[:1-400]');
      break;
    }
    case 'so': spec.so = seconds('so', v, 86_400); break;
    case 'du': spec.du = seconds('du', v, MAX_CLIP_SECONDS); if (!spec.du) fail(400, 'du must be above 0'); break;
  }
}

/** True when a path segment is a list of key_value options (so it is not the trailing file name). */
export const looksLikeTransform = seg => /^[a-z]{1,3}_[^,/]+(,[a-z]{1,3}_[^,/]+)*$/.test(seg);

export function parseTransform(rest = [], query = {}) {
  const spec = {};
  const segs = rest.filter(s => s !== '');
  if (segs.length > 6) fail(400, 'Too many path segments');

  let filename;
  // the last segment is the file name unless it is the only one and looks like options
  if (segs.length > 1 || (segs.length === 1 && !looksLikeTransform(segs[0]))) filename = segs.pop();

  for (const seg of segs) {
    if (!looksLikeTransform(seg)) fail(400, `Invalid transformation "${seg.slice(0, 60)}"`);
    for (const part of seg.split(',')) {
      const i = part.indexOf('_'), key = part.slice(0, i);
      if (!KEYS.has(key)) fail(400, `Unknown option "${key}"`);
      setOne(spec, key, part.slice(i + 1));
    }
  }

  // query form fills only what the path did not set
  for (const [rawKey, rawVal] of Object.entries(query)) {
    const key = ALIASES[rawKey] ?? rawKey;
    if (!KEYS.has(key) || (spec[key] !== undefined && key !== 'e')) continue;
    for (const v of [rawVal].flat()) if (typeof v === 'string' && v !== '') setOne(spec, key, v.slice(0, 40));
  }

  // "photo.webp" asks for webp; an explicit f_ wins
  const ext = filename && /\.([a-z0-9]{2,5})$/i.exec(filename)?.[1].toLowerCase();
  if (ext && spec.f === undefined && FORMATS.includes(ext) && ext !== 'auto') spec.f = ext === 'jpeg' ? 'jpg' : ext;
  return spec;
}
