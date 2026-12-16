import { mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { MEDIA } from '../../constants.js';
import { DiskCache } from './diskCache.js';
import { Lane, BusyError } from './lane.js';
import { Budget } from './budget.js';
import { AppError } from '../../../../shared/errors/AppError.js';
import { PermanentError } from '../../../processing/errors.js';
import { WORK_DIR } from '../../../processing/presets.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';
import { transformImage } from '../../../processing/processors/image/image.processor.js';
import { renderVideo, extractVideoFrame } from '../../../processing/processors/video/video.processor.js';

export const cache = new DiskCache({ dir: MEDIA.CACHE_DIR, maxBytes: MEDIA.CACHE_BYTES });
const lanes = {
  image: new Lane({ concurrency: MEDIA.IMAGE_CONCURRENCY, maxQueue: MEDIA.IMAGE_QUEUE }),
  video: new Lane({ concurrency: MEDIA.VIDEO_CONCURRENCY, maxQueue: MEDIA.VIDEO_QUEUE }),
};
export const missBudget = new Budget({ limit: MEDIA.MISSES_PER_WINDOW, windowMs: MEDIA.MISS_WINDOW_MS });
const flights = new Map();  // cache key -> the one run in progress; identical requests share it
const failures = new Map(); // cache key -> { error, until }

/** Downloads the original, builds the derivative into the cache directory and returns its cache entry. */
async function produce(asset, plan) {
  await mkdir(WORK_DIR, { recursive: true });
  const dir = await mkdtemp(join(WORK_DIR, 'media-'));
  const output = await cache.tempPath(plan.ext);
  try {
    const input = join(dir, 'input');
    await storage.downloadToFile(asset.objectKey, input);
    if (plan.kind === 'image') await transformImage(input, output, plan.opts);
    else if (plan.kind === 'frame') {
      const frame = join(dir, 'frame.jpg');
      await extractVideoFrame(input, frame, asset.extension, plan.opts.so);
      await transformImage(frame, output, plan.opts);
    } else await renderVideo(input, output, { ext: asset.extension, opts: plan.opts });
    if (!(await stat(output)).size) throw new Error('Empty output');
    return await cache.commit(plan.key, output, plan.ext);
  } catch (e) {
    await cache.discard(output);
    throw e;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/**
 * The cached derivative for a plan, building it if needed.
 * Identical concurrent requests share one run, the work is bounded per lane, and a file that failed is not retried for a while.
 * `beforeBuild` runs only when this call would start new work (used for the per-client budget).
 * Rejects with BusyError (lane full), AppError 422 (this file cannot be converted) or the underlying error.
 */
export async function ensure(asset, plan, beforeBuild) {
  const hit = await cache.get(plan.key);
  if (hit) return { entry: hit, hit: true };
  const bad = failures.get(plan.key);
  if (bad && bad.until > Date.now()) throw new AppError(bad.error.status ?? 500, bad.error.message);

  let flight = flights.get(plan.key);
  if (!flight) {
    beforeBuild?.(); // may throw 429; joining a run that is already going is free
    flight = lanes[plan.kind === 'video' ? 'video' : 'image'].run(() => produce(asset, plan))
      .then(entry => ({ entry, hit: false }), e => {
        if (e instanceof BusyError) throw e;
        const error = e instanceof PermanentError ? new AppError(422, e.message) : e;
        failures.set(plan.key, { error, until: Date.now() + (e instanceof PermanentError ? MEDIA.FAIL_MEMO_MS : MEDIA.BUSY_MEMO_MS) });
        if (failures.size > 500) failures.delete(failures.keys().next().value);
        throw error;
      })
      .finally(() => flights.delete(plan.key));
    flight.catch(() => {}); // a video request may stop waiting; its failure is still recorded above
    flights.set(plan.key, flight);
  }
  return flight;
}

export const mediaStats = () => ({ cache: cache.stats(), image: lanes.image.stats(), video: lanes.video.stats(), inFlight: flights.size });
