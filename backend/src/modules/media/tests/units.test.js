import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTransform, looksLikeTransform } from '../services/media/parseTransform.js';
import { buildPlan, negotiate } from '../services/media/buildPlan.js';
import { Lane, BusyError } from '../services/media/lane.js';
import { Budget } from '../services/media/budget.js';
import { videoSize } from '../../processing/processors/video/video/videoSize.js';
import { imageQuality, videoCrf, vp9Crf } from '../../processing/presets.js';

const img = { _id: 'i1', category: 'image', extension: 'jpg', checksum: 'e', size: 10 };
const vid = { _id: 'v1', category: 'video', extension: 'mov', checksum: 'e', size: 10 };
const status = fn => { try { fn(); } catch (e) { return e.status; } };

test('parser: path options, aliases and file-extension format', () => {
  assert.deepEqual(parseTransform(['w_400,h_300,c_fill,g_auto,q_auto:low,f_webp', 'photo.jpg']), { w: 400, h: 300, c: 'fill', g: 'auto', q: 'low', f: 'webp' });
  assert.deepEqual(parseTransform(['photo.webp'], { width: '200', quality: '60' }), { w: 200, q: 60, f: 'webp' });
  assert.deepEqual(parseTransform(['w_100'], { w: '999' }), { w: 100 }, 'path beats query');
  assert.deepEqual(parseTransform(['f_jpg', 'x.webp']), { f: 'jpg' }, 'explicit f_ beats the extension');
  assert.deepEqual(parseTransform(['e_grayscale,e_blur:300']), { e: { grayscale: true, blur: 300 } });
  assert.deepEqual(parseTransform([], { e: ['blur:50', 'grayscale'] }), { e: { blur: 50, grayscale: true } });
  assert.equal(parseTransform(['a_-90']).a, 270);
  assert.equal(parseTransform(['b_rgb:F80']).b, 'ff8800');
  assert.deepEqual(parseTransform(['q_auto']), { q: 'good' });
  assert.deepEqual(parseTransform(['logo.png']), { f: 'png' }, 'a lone file name is not options, but its extension picks the format');
  assert.deepEqual(parseTransform(['logo']), {});
  assert.deepEqual(parseTransform([], { v: '3', utm_source: 'x' }), {}, 'unknown query names are ignored');
  assert.ok(looksLikeTransform('w_1') && !looksLikeTransform('photo.jpg'));
});

test('parser: bad input is a 400', () => {
  for (const bad of [['zz_1'], ['w_abc'], ['w_-5'], ['c_banana'], ['q_0'], ['q_101'], ['q_auto:max'], ['dpr_9'], ['a_45'], ['b_nope'], ['e_blur:0'], ['e_sepia'], ['f_gif'], ['so_x'], ['du_0'], ['du_9999'], ['not,options', 'photo.jpg'], Array(7).fill('w_1')])
    assert.equal(status(() => parseTransform(bad)), 400, JSON.stringify(bad));
});

test('plan: same meaning, same cache key', () => {
  const k = (spec, asset = img, accept) => buildPlan(spec, asset, accept).key;
  assert.equal(k({ w: 200, dpr: 2 }), k({ w: 400 }));
  assert.equal(k({ e: { blur: 5, grayscale: true } }), k({ e: { grayscale: true, blur: 5 } }));
  assert.equal(k({ w: 100, q: 'good' }), k({ w: 100 }), 'default quality is q_auto:good');
  assert.equal(k({ f: 'auto', w: 9 }, img, 'image/webp'), k({ f: 'webp', w: 9 }));
  assert.notEqual(k({ w: 100 }), k({ w: 101 }));
  assert.notEqual(k({ w: 100 }), k({ w: 100 }, { ...img, checksum: 'other' }), 'a replaced file gets new keys');
  assert.equal(k({ w: 100, q: 10, f: 'png' }), k({ w: 100, q: 90, f: 'png' }), 'quality cannot change a PNG');
});

test('plan: originals, formats and limits', () => {
  assert.equal(buildPlan({}, img).kind, 'original');
  assert.equal(buildPlan({ f: 'jpg' }, img).kind, 'original', 'already jpg');
  assert.equal(buildPlan({ f: 'auto' }, img, '*/*').kind, 'original');
  assert.equal(buildPlan({ f: 'auto' }, img, 'image/avif').ext, 'avif');
  assert.equal(buildPlan({ f: 'auto' }, img, 'image/avif').vary, true);
  assert.equal(negotiate('image/webp,*/*', 'png'), 'webp');
  assert.equal(buildPlan({ q: 50 }, img).kind, 'image');
  assert.equal(buildPlan({ w: 99999, c: 'scale' }, img).opts.w, 4096, 'clamped, not rejected');
  assert.equal(buildPlan({ w: 99999, c: 'scale' }, vid).opts.w, 1920);
  assert.equal(status(() => buildPlan({ w: 10, c: 'fill' }, img)), 400);
  assert.equal(status(() => buildPlan({ f: 'mp4' }, img)), 400);
  assert.equal(status(() => buildPlan({ so: 1 }, img)), 400);
  assert.equal(status(() => buildPlan({ e: { blur: 1 } }, vid)), 400);
  assert.equal(status(() => buildPlan({ w: 10, c: 'pad', h: 10 }, vid)), 400);
  assert.equal(status(() => buildPlan({ w: 10 }, { ...img, extension: 'svg' })), 415);
  assert.equal(status(() => buildPlan({ w: 10 }, { ...img, extension: 'gif' })), 415);
  assert.equal(status(() => buildPlan({ w: 10 }, { ...img, category: 'audio', extension: 'mp3' })), 415);
});

test('plan: videos', () => {
  assert.equal(buildPlan({}, vid).kind, 'original');
  assert.equal(buildPlan({ f: 'mp4' }, vid).kind, 'video', 'a mov asked for as mp4 is converted');
  assert.equal(buildPlan({ f: 'mp4' }, { ...vid, extension: 'mp4' }).kind, 'original');
  assert.equal(buildPlan({ f: 'auto' }, vid).ext, 'mp4');
  const frame = buildPlan({ f: 'webp', so: 3, w: 200 }, vid);
  assert.equal(frame.kind, 'frame');
  assert.equal(frame.opts.so, 3);
  assert.equal(status(() => buildPlan({ f: 'jpg', du: 3 }, vid)), 400);
  assert.equal(buildPlan({ du: 5, so: 1 }, vid).opts.du, 5);
});

test('video size', () => {
  assert.deepEqual(videoSize(1920, 1080, { h: 720 }), { width: 1280, height: 720 });
  assert.deepEqual(videoSize(1080, 1920, { h: 720 }), { width: 406, height: 720 }, 'portrait: height is the limit, width rounds to even');
  assert.deepEqual(videoSize(640, 360, { w: 1280 }), { width: 640, height: 360 }, 'limit never enlarges');
  assert.deepEqual(videoSize(640, 360, { w: 1280, c: 'fit' }), { width: 1280, height: 720 });
  assert.deepEqual(videoSize(640, 360, { w: 100, h: 100, c: 'scale' }), { width: 100, height: 100 });
  assert.deepEqual(videoSize(641, 361, {}), { width: 642, height: 362 });
});

test('quality maps', () => {
  assert.equal(imageQuality('jpg', 80), 80);
  assert.ok(imageQuality('avif', 80) < imageQuality('webp', 80) && imageQuality('webp', 80) < imageQuality('jpg', 80));
  assert.equal(imageQuality('jpg', 'eco') < imageQuality('jpg', 'best'), true);
  assert.ok(videoCrf(100) < videoCrf(50) && videoCrf('best') < videoCrf('eco'));
  assert.equal(videoCrf('good'), 25);
  assert.ok(vp9Crf('good') > videoCrf('good') && vp9Crf(1) <= 63);
});

test('lane runs a limited number at once, queues, then refuses', async () => {
  const lane = new Lane({ concurrency: 1, maxQueue: 1 });
  let release; const gate = new Promise(r => { release = r; });
  const a = lane.run(() => gate), b = lane.run(async () => 'b');
  await assert.rejects(lane.run(async () => 'c'), BusyError);
  assert.deepEqual(lane.stats(), { running: 1, waiting: 1 });
  release('a');
  assert.deepEqual(await Promise.all([a, b]), ['a', 'b']);
  assert.equal(await lane.run(async () => 'again'), 'again', 'capacity comes back');
  await assert.rejects(lane.run(() => { throw new Error('sync'); }), /sync/);
  assert.equal(await lane.run(async () => 'still works'), 'still works');
});

test('budget', () => {
  const b = new Budget({ limit: 2, windowMs: 50 });
  b.take('x'); b.take('x');
  assert.equal(status(() => b.take('x')), 429);
  b.take('y');
  return new Promise(r => setTimeout(r, 60)).then(() => b.take('x'));
});
