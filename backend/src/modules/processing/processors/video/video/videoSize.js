const even = n => Math.max(2, Math.round(n / 2) * 2); // H.264 and VP9 in 4:2:0 need even sizes

/**
 * Output size for a video of iw x ih.
 *   limit  fit inside w x h, never larger than the source
 *   fit    fit inside w x h, may be larger
 *   scale  exactly w x h when both are given (stretches), otherwise keeps the shape
 */
export function videoSize(iw, ih, { w, h, c = 'limit' } = {}) {
  let tw = iw, th = ih;
  if (w || h) {
    if (c === 'scale') { tw = w ?? iw * (h / ih); th = h ?? ih * (w / iw); }
    else {
      let r = Math.min(w ? w / iw : Infinity, h ? h / ih : Infinity);
      if (c === 'limit') r = Math.min(r, 1);
      tw = iw * r; th = ih * r;
    }
  }
  return { width: even(tw), height: even(th) };
}
