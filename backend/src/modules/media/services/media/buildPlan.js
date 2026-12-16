import { createHash } from 'node:crypto';
import { fail } from '../../../../shared/errors/AppError.js';
import { IMAGE_EXTS, VIDEO_EXTS, DEFAULT_QUALITY } from '../../../processing/presets.js';
import { PIPELINE_VERSION, MAX_IMAGE_SIDE, MAX_VIDEO_SIDE, IMAGE_OUT, VIDEO_OUT, MIME } from '../../constants.js';

const IMAGE_ONLY = ['g', 'a', 'b', 'e'];
const sourceFormat = ext => (ext === 'jpeg' ? 'jpg' : ext);
const clamp = (v, max) => (v === undefined ? undefined : Math.min(v, max));

/** The best format the browser says it can show. Only used for f_auto. */
export const negotiate = (accept = '', fallback) => (/image\/avif/.test(accept) ? 'avif' : /image\/webp/.test(accept) ? 'webp' : fallback);

/**
 * Turns "what the URL asked for" + "what the file is" into one exact description of the work.
 *
 * kind: 'original'  nothing to do, send the file as it is
 *       'image'     re-encode an image
 *       'frame'     a still taken from a video, then treated like an image
 *       'video'     transcode a video
 *
 * The returned `key` is the same for every URL that means the same thing (w_200,dpr_2 and w_400 share one file),
 * which is what keeps the cache small.
 */
export function buildPlan(spec, asset, accept) {
  const { category, extension } = asset;
  const isImage = category === 'image' && IMAGE_EXTS.includes(extension);
  const isVideo = category === 'video' && VIDEO_EXTS.includes(extension);
  if (!isImage && !isVideo) fail(415, category === 'image' ? 'This image type cannot be transformed (SVG and GIF are served as they are)' : 'Only images and videos can be transformed');

  const empty = !Object.keys(spec).length;
  let vary = false, format = spec.f;
  if (format === 'auto') {
    vary = isImage; // video requests do not carry a useful Accept header, so auto means mp4
    format = isImage ? negotiate(accept, sourceFormat(extension)) : 'mp4';
  }

  const dpr = spec.dpr && (spec.w || spec.h) ? spec.dpr : 1;
  const wantsFrame = isVideo && IMAGE_OUT.includes(format);
  const imageLike = isImage || wantsFrame;
  const side = imageLike ? MAX_IMAGE_SIDE : MAX_VIDEO_SIDE;
  const w = clamp(spec.w && Math.round(spec.w * dpr), side), h = clamp(spec.h && Math.round(spec.h * dpr), side);
  const crop = spec.c ?? 'limit';

  if ((crop === 'fill' || crop === 'pad') && !(w && h)) fail(400, `c_${crop} needs both w and h`);

  if (imageLike) {
    format ??= sourceFormat(extension);
    if (isImage && !IMAGE_OUT.includes(format)) fail(400, `Images cannot be delivered as ${format}`);
    if (spec.du !== undefined) fail(400, isImage ? 'du only applies to videos' : 'du does not apply to a still frame');
    if (isImage && spec.so !== undefined) fail(400, 'so only applies to videos');
  } else {
    format ??= 'mp4';
    if (!VIDEO_OUT.includes(format)) fail(400, `Videos cannot be delivered as ${format}`);
    for (const k of IMAGE_ONLY) if (spec[k] !== undefined) fail(400, `${k} only applies to images (or a video frame: add f_jpg)`);
    if (crop === 'fill' || crop === 'pad') fail(400, `c_${crop} is not supported for videos (use limit, fit or scale)`);
  }

  // nothing asked for, or only what the file already is
  const same = imageLike ? !wantsFrame && format === sourceFormat(extension) : format === 'mp4' && extension === 'mp4';
  const plain = !w && !h && spec.q === undefined && spec.a === undefined && spec.e === undefined && spec.b === undefined && spec.so === undefined && spec.du === undefined;
  if (same && plain) return { kind: 'original', vary };
  if (empty && !wantsFrame && !isImage) return { kind: 'original', vary }; // a bare video URL is the original, whatever its container

  const opts = {
    w, h, c: crop, q: spec.q ?? DEFAULT_QUALITY, format,
    ...(imageLike && { g: spec.g ?? 'center', a: spec.a ?? 0, b: spec.b, e: spec.e && { grayscale: spec.e.grayscale, blur: spec.e.blur, sharpen: spec.e.sharpen } }),
    ...(isVideo && { so: spec.so ?? 0, ...(!wantsFrame && { du: spec.du }) }),
  };
  // PNG is always lossless, so quality never changes its bytes
  if (format === 'png') opts.q = DEFAULT_QUALITY;
  // padding colour only matters when padding (and for JPEG, which has no transparency)
  if (opts.b !== undefined && crop !== 'pad' && format !== 'jpg') delete opts.b;
  if (opts.g && !(crop === 'fill')) opts.g = 'center';

  const kind = isImage ? 'image' : wantsFrame ? 'frame' : 'video';
  const identity = { v: PIPELINE_VERSION, id: String(asset._id), etag: asset.checksum, size: asset.size, kind, ...opts };
  const key = createHash('sha256').update(JSON.stringify(identity)).digest('hex').slice(0, 40);
  return { kind, key, ext: format, mime: MIME[format], opts, vary };
}
