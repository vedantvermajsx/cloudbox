import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { startServer } from './harness.js';
import { MEDIA } from '../constants.js';
import { missBudget } from '../services/media/engine.js';

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;
const P = { jpg: 'JPGJPGJPGJPGJPGJPGJPG1', png: 'PNGPNGPNGPNGPNGPNGPNG1', gif: 'GIFGIFGIFGIFGIFGIFGIF1', anim: 'ANIMANIMANIMANIMANIM1', priv: 'PRIVPRIVPRIVPRIVPRIV1', mp4: 'MP4MP4MP4MP4MP4MP4MP41', bad: 'BADBADBADBADBADBADBA1' };
const LINK = 'LINKTOKENLINKTOKEN12345678';
let srv, jpeg, png, video;

const asset = (id, publicId, ext, category, mime, buf, extra = {}) => ({ _id: id, id, publicId, visibility: 'public', status: 'ready', ownerId: 'u1', originalName: `Holiday ${id}.${ext}`,
  objectKey: `k/${id}`, extension: ext, category, mimeType: mime, size: buf.length, checksum: `"etag-${id}"`, ...extra });
const get = (path, headers) => fetch(srv.base + path, { headers, redirect: 'manual' });
const read = async (path, headers) => { const r = await get(path, headers); return { r, buf: Buffer.from(await r.arrayBuffer()) }; };
const dims = async buf => { const m = await sharp(buf).metadata(); return { width: m.width, height: m.height, format: m.format, alpha: m.hasAlpha, exif: m.exif }; };

before(async () => {
  // a 2000x1500 picture stored with EXIF orientation 6 (so it is really 1500 wide x 2000 tall) and GPS-like EXIF data
  const raw = Buffer.alloc(2000 * 1500 * 3);
  for (let i = 0; i < raw.length; i++) raw[i] = (Math.sin(i / 997) * 90 + Math.cos(i / 31) * 60 + 128 + (i * 2654435761 % 23)) & 255;
  jpeg = await sharp(raw, { raw: { width: 2000, height: 1500, channels: 3 } }).jpeg({ quality: 92 }).withExif({ IFD0: { Copyright: 'secret-owner' } }).withMetadata({ orientation: 6 }).toBuffer();
  png = await sharp({ create: { width: 800, height: 400, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0.5 } } }).png().toBuffer();
  const frame = c => sharp({ create: { width: 60, height: 60, channels: 3, background: c } }).png().toBuffer(); // frames must differ or WebP stores one
  const anim = await sharp([await frame({ r: 9, g: 99, b: 199 }), await frame({ r: 200, g: 10, b: 10 })], { join: { animated: true } }).webp().toBuffer();
  assert.equal((await sharp(anim).metadata()).pages, 2, 'fixture is animated');
  const gif = Buffer.from('GIF89a');
  const objects = { 'k/jpg': jpeg, 'k/png': png, 'k/gif': gif, 'k/anim': anim, 'k/priv': jpeg, 'k/bad': Buffer.from('this is not a video at all') };
  const assets = [
    asset('jpg', P.jpg, 'jpg', 'image', 'image/jpeg', jpeg), asset('png', P.png, 'png', 'image', 'image/png', png), asset('gif', P.gif, 'gif', 'image', 'image/gif', gif),
    asset('anim', P.anim, 'webp', 'image', 'image/webp', anim), asset('priv', P.priv, 'jpg', 'image', 'image/jpeg', jpeg, { visibility: 'private' }),
    asset('bad', P.bad, 'mp4', 'video', 'video/mp4', objects['k/bad']),
  ];
  if (hasFfmpeg) {
    const out = join(mkdtempSync(join(tmpdir(), 'media-test-src-')), 'src.mp4');
    const r = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1280x720:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '4', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', out]);
    assert.equal(r.status, 0, String(r.stderr));
    video = readFileSync(out);
    objects['k/mp4'] = video;
    assets.push(asset('mp4', P.mp4, 'mp4', 'video', 'video/mp4', video));
  }
  srv = await startServer({ objects, assets, links: { [LINK]: 'priv' } });
});
after(() => srv.close());

test('resizes, applies EXIF orientation, strips metadata and sends delivery headers', async () => {
  const { r, buf } = await read(`/${P.jpg}/w_400`);
  assert.equal(r.status, 200);
  const d = await dims(buf);
  assert.deepEqual([d.width, d.height, d.format], [400, 533, 'jpeg'], 'portrait because of EXIF orientation 6');
  assert.equal(d.exif, undefined, 'metadata is dropped');
  assert.ok(!buf.includes(Buffer.from('secret-owner')));
  assert.equal(r.headers.get('content-type'), 'image/jpeg');
  assert.equal(r.headers.get('cache-control'), `public, max-age=${MEDIA.MAX_AGE}`);
  assert.equal(r.headers.get('cross-origin-resource-policy'), 'cross-origin', 'helmet default would block <img> from the web app');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-disposition'), /^inline; filename\*=UTF-8''Holiday%20jpg\.jpg$/);
  assert.ok(r.headers.get('etag'));
});

test('second request is a cache hit with no new download; equivalent URLs share the file', async () => {
  const before = srv.stats.downloads;
  const a = await get(`/${P.jpg}/w_400`);
  assert.equal(a.headers.get('x-media-cache'), 'HIT');
  const b = await get(`/${P.jpg}/w_200,dpr_2`);
  assert.equal(b.headers.get('x-media-cache'), 'HIT');
  const c = await get(`/${P.jpg}/w_400?v=cachebuster`);
  assert.equal(c.headers.get('x-media-cache'), 'HIT');
  assert.equal(srv.stats.downloads, before);
  // raw http: fetch() adds Cache-Control: no-cache to conditional requests, which makes servers skip the 304
  const status = await new Promise((resolve, reject) => http.get(srv.base + `/${P.jpg}/w_400`, { headers: { 'if-none-match': a.headers.get('etag') } }, res => { res.resume(); resolve(res.statusCode); }).on('error', reject));
  assert.equal(status, 304);
});

test('concurrent identical requests share one run', async () => {
  const before = srv.stats.downloads;
  const rs = await Promise.all(Array.from({ length: 6 }, () => get(`/${P.jpg}/w_333,h_222,c_fill`)));
  assert.deepEqual(rs.map(r => r.status), Array(6).fill(200));
  assert.equal(srv.stats.downloads - before, 1);
});

test('crop modes', async () => {
  const size = async p => { const d = await dims((await read(`/${P.jpg}/${p}`)).buf); return [d.width, d.height]; };
  assert.deepEqual(await size('w_300,h_300,c_fill,g_auto'), [300, 300]);
  assert.deepEqual(await size('w_300,h_300,c_pad,b_rgb:ff0000'), [300, 300]);
  assert.deepEqual(await size('w_300,h_300'), [225, 300], 'limit fits inside');
  assert.deepEqual(await size('w_300,h_300,c_scale'), [300, 300], 'scale stretches');
  assert.deepEqual(await size('w_100,a_90'), [100, 75], 'rotated to landscape first');
  assert.deepEqual(await size('w_5000'), [1500, 2000], 'limit never enlarges');
  assert.deepEqual(await size('h_6000,c_fit'), [3072, 4096], 'enlarging modes are clamped to 4096');
});

test('padding colour really shows up', async () => {
  const { buf } = await read(`/${P.png}/w_400,h_400,c_pad,b_rgb:00ff00,f_png`);
  const { data, info } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height], [400, 400]);
  assert.deepEqual([...data.subarray(0, 3)], [0, 255, 0], 'top-left pixel is padding');
});

test('quality and format: lower q is smaller; avif is smaller than jpg; f_auto follows Accept', async () => {
  const bytes = async p => (await read(`/${P.jpg}/${p}`)).buf.length;
  const [q30, q60, q90] = [await bytes('w_800,q_30'), await bytes('w_800,q_60'), await bytes('w_800,q_90')];
  assert.ok(q30 < q60 && q60 < q90, `${q30} < ${q60} < ${q90}`);
  assert.ok(await bytes('w_800,q_auto:eco') < await bytes('w_800,q_auto:best'));
  const jpg = await bytes('w_800,q_80'), avif = await bytes('w_800,q_80,f_avif');
  assert.ok(avif < jpg, `jpg ${jpg} avif ${avif}`);

  for (const [accept, type] of [['image/avif,image/webp,*/*', 'image/avif'], ['image/webp,*/*', 'image/webp'], ['*/*', 'image/jpeg'], [undefined, 'image/jpeg']]) {
    const r = await get(`/${P.jpg}/w_300,f_auto`, accept ? { accept } : {});
    assert.equal(r.headers.get('content-type'), type, accept);
    assert.match(r.headers.get('vary'), /Accept/);
  }
  const ext = await get(`/${P.jpg}/photo.webp?w=250`);
  assert.equal(ext.headers.get('content-type'), 'image/webp');
  assert.match(ext.headers.get('content-disposition'), /Holiday%20jpg\.webp/);
});

test('alpha: kept for webp/png, flattened for jpg', async () => {
  assert.equal((await dims((await read(`/${P.png}/w_200,f_webp`)).buf)).alpha, true);
  assert.equal((await dims((await read(`/${P.png}/w_200`)).buf)).alpha, true);
  const { buf } = await read(`/${P.png}/w_200,f_jpg`);
  assert.equal((await dims(buf)).alpha, false);
  const { data } = await sharp(buf).raw().toBuffer({ resolveWithObject: true });
  assert.ok(data[0] > 200 && data[1] > 100 && data[2] > 100, 'semi-transparent red over white is pink');
});

test('effects change the picture', async () => {
  const gray = await sharp((await read(`/${P.png}/w_100,e_grayscale,f_png`)).buf).stats();
  assert.ok(Math.abs(gray.channels[0].mean - gray.channels[1].mean) < 1, 'channels equal when grayscale');
  const plain = (await read(`/${P.jpg}/w_200,q_90`)).buf.length, blur = (await read(`/${P.jpg}/w_200,q_90,e_blur:400`)).buf.length;
  assert.ok(blur < plain, 'blurred image compresses smaller');
});

test('no transformation (or one that changes nothing) redirects to the original', async () => {
  for (const path of [`/${P.jpg}`, `/${P.jpg}/photo.jpg`, `/${P.jpg}/f_jpg`]) {
    const r = await get(path);
    assert.equal(r.status, 302, path);
    assert.match(r.headers.get('location'), /^https?:\/\/.*bucket.*Holiday/s);
    assert.equal(r.headers.get('x-media-status'), 'original');
  }
});

test('access: private files, unknown keys and share links', async () => {
  assert.equal((await get(`/${P.priv}/w_100`)).status, 404, 'private file is not reachable by its id');
  assert.equal((await get('/NOSUCHKEYNOSUCHKEY12345/w_100')).status, 404);
  assert.equal((await get('/short/w_100')).status, 404);
  const ok = await get(`/${LINK}/w_100`);
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), `private, max-age=${MEDIA.LINK_MAX_AGE}`);
  srv.revokeLink(LINK);
  assert.equal((await get(`/${LINK}/w_100`)).status, 404, 'revoked link stops delivery even though the file is cached');
});

test('errors are JSON with the right status', async () => {
  const msg = async (path, status) => { const r = await get(path); assert.equal(r.status, status, path); return (await r.json()).message; };
  assert.match(await msg(`/${P.jpg}/zz_1`, 400), /Unknown option/);
  assert.match(await msg(`/${P.jpg}/w_abc`, 400), /whole number/);
  assert.match(await msg(`/${P.jpg}/w_100,c_fill`, 400), /both w and h/);
  assert.match(await msg(`/${P.jpg}/f_mp4`, 400), /cannot be delivered/);
  assert.match(await msg(`/${P.gif}/w_100`, 415), /cannot be transformed/);
  assert.match(await msg(`/${P.anim}/w_30`, 422), /Animated/);
});

test('a file that cannot be processed is remembered, not retried on every request', async () => {
  const before = srv.stats.downloads;
  await get(`/${P.anim}/w_31`);
  const mid = srv.stats.downloads;
  assert.equal(mid - before, 1);
  assert.equal((await get(`/${P.anim}/w_31`)).status, 422);
  assert.equal(srv.stats.downloads, mid);
});

test('range requests work on derived files', async () => {
  const full = await read(`/${P.jpg}/w_600,q_90`);
  const part = await get(`/${P.jpg}/w_600,q_90`, { range: 'bytes=0-99' });
  assert.equal(part.status, 206);
  assert.equal((await part.arrayBuffer()).byteLength, 100);
  assert.equal(part.headers.get('accept-ranges'), 'bytes');
  assert.ok(full.buf.length > 100);
});

test('per-client budget limits new variants but never cached ones', async () => {
  const saved = missBudget.limit;
  try {
    missBudget.limit = 3;
    // earlier tests used this client's budget, so drive it to the edge with fresh variants
    const statuses = [];
    for (let i = 0; i < 12; i++) statuses.push((await get(`/${P.jpg}/w_${501 + i}`)).status);
    assert.ok(statuses.includes(429), statuses.join());
    assert.equal((await get(`/${P.jpg}/w_400`)).status, 200, 'already built variants are unaffected');
  } finally { missBudget.limit = saved; }
});

test('video: poster frame, transcode with quality, webm clip, bad file', { skip: !hasFfmpeg }, async () => {
  const probe = buf => {
    const f = join(mkdtempSync(join(tmpdir(), 'media-test-probe-')), 'p');
    spawnSync('sh', ['-c', 'cat > "$0"', f], { input: buf });
    const j = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_streams', '-show_format', f]).stdout);
    const v = j.streams.find(s => s.codec_type === 'video');
    return { codec: v.codec_name, width: v.width, height: v.height, duration: Number(j.format.duration), audio: j.streams.some(s => s.codec_type === 'audio'), size: buf.length };
  };

  const poster = await read(`/${P.mp4}/w_320,f_jpg,so_2`);
  assert.equal(poster.r.headers.get('content-type'), 'image/jpeg');
  assert.deepEqual([(await dims(poster.buf)).width, (await dims(poster.buf)).height], [320, 180]);

  const lo = await read(`/${P.mp4}/h_360,q_auto:eco`);
  assert.equal(lo.r.headers.get('content-type'), 'video/mp4');
  const a = probe(lo.buf);
  assert.deepEqual([a.codec, a.width, a.height, a.audio], ['h264', 640, 360, true]);
  const hi = probe((await read(`/${P.mp4}/h_360,q_auto:best`)).buf);
  assert.ok(hi.size > a.size, `best ${hi.size} > eco ${a.size}`);
  assert.equal((await get(`/${P.mp4}/h_360,q_auto:eco`)).headers.get('x-media-cache'), 'HIT');

  const clip = probe((await read(`/${P.mp4}/w_320,f_webm,so_1,du_2`)).buf);
  assert.equal(clip.codec, 'vp9');
  assert.deepEqual([clip.width, clip.height], [320, 180]);
  assert.ok(clip.duration > 1.8 && clip.duration < 2.3, `clip is ${clip.duration}s`);

  const range = await get(`/${P.mp4}/h_360,q_auto:eco`, { range: 'bytes=0-9' });
  assert.equal(range.status, 206, 'seeking works');

  assert.equal((await get(`/${P.mp4}`)).status, 302, 'a bare video URL is the original');
});

test('video: bad file fails once and is remembered', { skip: !hasFfmpeg }, async () => {
  const r = await get(`/${P.bad}/h_360`);
  assert.equal(r.status, 422);
  assert.match((await r.json()).message, /could not be read/);
  const n = srv.stats.downloads;
  assert.equal((await get(`/${P.bad}/h_360`)).status, 422);
  assert.equal(srv.stats.downloads, n);
});

test('video: a slow conversion falls back to the original, then the finished file is served', { skip: !hasFfmpeg }, async () => {
  const saved = MEDIA.VIDEO_WAIT_MS;
  try {
    MEDIA.VIDEO_WAIT_MS = 1;
    const r = await get(`/${P.mp4}/w_480,q_auto:low,f_webm,so_0.5`);
    assert.equal(r.status, 302);
    assert.equal(r.headers.get('x-media-status'), 'processing');
    assert.equal(r.headers.get('cache-control'), 'no-store', 'the fallback must not be cached');
    const until = Date.now() + 30_000;
    let last;
    while (Date.now() < until) {
      last = await get(`/${P.mp4}/w_480,q_auto:low,f_webm,so_0.5`);
      if (last.status === 200) break;
      await last.arrayBuffer();
      await new Promise(res => setTimeout(res, 300));
    }
    assert.equal(last.status, 200);
    assert.equal(last.headers.get('content-type'), 'video/webm');
  } finally { MEDIA.VIDEO_WAIT_MS = saved; }
});
