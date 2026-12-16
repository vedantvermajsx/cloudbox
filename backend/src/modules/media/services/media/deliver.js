import { parseTransform } from './parseTransform.js';
import { buildPlan } from './buildPlan.js';
import { resolveSource } from './resolveSource.js';
import { ensure, cache, missBudget } from './engine.js';
import { BusyError } from './lane.js';
import { MEDIA } from '../../constants.js';
import { generateDownloadUrl } from '../../../storage/adapters/filebase.adapter.js';
import { fail } from '../../../../shared/errors/AppError.js';

const PENDING = Symbol('pending');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms).unref());

const filenameFor = (name, ext) => `inline; filename*=UTF-8''${encodeURIComponent(`${name.replace(/\.[^.]*$/, '').slice(0, 200)}.${ext}`)}`;

async function redirectToOriginal(res, asset, viaLink, status) {
  res.set('X-Media-Status', status);
  // a signed link lasts at least 15 minutes, so a 5 minute redirect cache is safe
  res.set('Cache-Control', status === 'original' ? `${viaLink ? 'private' : 'public'}, max-age=${MEDIA.LINK_MAX_AGE}` : 'no-store');
  res.redirect(302, await generateDownloadUrl(asset, false, undefined, undefined, true));
}

/**
 * GET /api/media/:key{/*rest}
 *
 * Serves a public file (or a shared link's file) transformed as the URL asks, building and caching it on the first request.
 * Videos can take minutes, so a first request waits a few seconds and then gets the original while the conversion
 * finishes in the background; later requests get the converted file.
 */
export async function deliver(req, res) {
  const spec = parseTransform(req.params.rest, req.query);
  const { asset, viaLink } = await resolveSource(req.params.key);
  const plan = buildPlan(spec, asset, req.headers.accept);
  if (plan.vary) res.vary('Accept');
  if (plan.kind === 'original') return redirectToOriginal(res, asset, viaLink, 'original');

  let result;
  const build = () => ensure(asset, plan, () => missBudget.take(req.ip));
  try {
    result = plan.kind === 'video' ? await Promise.race([build(), sleep(MEDIA.VIDEO_WAIT_MS).then(() => PENDING)]) : await build();
  } catch (e) {
    if (e instanceof BusyError) {
      if (plan.kind === 'video') return redirectToOriginal(res, asset, viaLink, 'busy');
      res.set('Retry-After', '5');
    }
    throw e;
  }
  if (result === PENDING) return redirectToOriginal(res, asset, viaLink, 'processing');

  cache.pin(plan.key, res);
  res.set({
    'Content-Type': plan.mime,
    'Content-Disposition': filenameFor(asset.originalName, plan.ext),
    'Cache-Control': viaLink ? `private, max-age=${MEDIA.LINK_MAX_AGE}` : `public, max-age=${MEDIA.MAX_AGE}`,
    'Cross-Origin-Resource-Policy': 'cross-origin', // helmet's same-origin default would block <img src> from the web app
    'X-Media-Cache': result.hit ? 'HIT' : 'MISS',
  });
  await new Promise((resolve, reject) => res.sendFile(result.entry.path, { cacheControl: false, dotfiles: 'allow' },
    err => (err && !res.headersSent && err.code !== 'ECONNABORTED' ? reject(err) : resolve())));
}
