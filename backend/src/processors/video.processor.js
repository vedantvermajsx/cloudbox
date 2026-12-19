import { promisify } from 'node:util';
import { execFile, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { stat } from 'node:fs/promises';
import { DEMUXERS, VIDEO_TIMEOUT_MS, MAX_VIDEO_SECONDS, MAX_OUTPUT_BYTES, videoCrf, vp9Crf } from '../utils/presets.js';
import { PermanentError } from '../errors/PermanentError.js';

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
const children = new Set();
// a crashing or restarting API must not leave encoders running
process.on('exit', () => { for (const c of children) c.kill('SIGKILL'); });

const rotated = v => Math.abs(Number(v.side_data_list?.find(d => 'rotation' in d)?.rotation ?? v.tags?.rotate ?? 0)) % 180 === 90;

export async function probe(input, ext) {
  const demuxer = DEMUXERS[ext];
  if (!demuxer) throw new PermanentError('This video type cannot be converted');
  let out;
  try {
    ({ stdout: out } = await run(FFPROBE, ['-v', 'error', '-protocol_whitelist', 'file', '-f', demuxer, '-print_format', 'json', '-show_streams', '-show_format', input],
      { timeout: 30_000, maxBuffer: 2 * 1024 ** 2 }));
  } catch (e) {
    if (e.code === 'ENOENT') throw e; // ffprobe missing is a server problem, not the user's file
    throw new PermanentError('This video could not be read');
  }
  const info = JSON.parse(out);
  const v = info.streams?.find(s => s.codec_type === 'video' && !s.disposition?.attached_pic);
  if (!v?.width || !v?.height) throw new PermanentError('No video track found');
  const swap = rotated(v);
  return { width: swap ? v.height : v.width, height: swap ? v.width : v.height, duration: Number(info.format?.duration) || 0, demuxer };
}

/** Builds the scale filter. "720" always means the shorter side, so portrait clips become 720x1280. */
export const scaleFilter = (width, height, target) => (width < height ? `scale=${target}:-2` : `scale=-2:${target}`);

/**
 * Runs ffmpeg with `-progress pipe:1`. Kills it (and rejects with PermanentError) on timeout or when the output
 * grows past `maxBytes`. `duration` (seconds) turns ffmpeg's progress into a 0-99 percentage for `onProgress`.
 */
export function runFfmpeg(args, { output, maxBytes, duration, onProgress, timeoutMs = VIDEO_TIMEOUT_MS, tooLong = 'Conversion took too long', tooBig = 'The converted video would be too large' }) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    children.add(child);
    let stderr = '', abort = null, lastCheck = 0;
    const stop = error => { abort ??= error; child.kill('SIGKILL'); };
    const timer = setTimeout(() => stop(new PermanentError(tooLong)), timeoutMs);
    child.stderr.on('data', d => { stderr = (stderr + d).slice(-2000); });
    createInterface({ input: child.stdout }).on('line', async line => {
      const m = /^out_time_us=(\d+)/.exec(line);
      if (!m || Date.now() - lastCheck < 1000) return;
      lastCheck = Date.now();
      if (duration) onProgress?.(Math.min(99, Math.round(Number(m[1]) / (duration * 10_000))));
      const size = await stat(output).then(s => s.size, () => 0);
      if (size > maxBytes) stop(new PermanentError(tooBig));
    });
    child.on('error', e => { clearTimeout(timer); children.delete(child); reject(e); });
    child.on('close', code => {
      clearTimeout(timer); children.delete(child);
      if (abort) return reject(abort);
      code === 0 ? resolve() : reject(new Error(`ffmpeg exited with ${code}: ${stderr.trim()}`));
    });
  });
}

/**
 * Re-encodes to H.264/AAC MP4 at the target short side. Never upscales.
 * Stops (and rejects with PermanentError) on timeout or when the output grows past `maxBytes`.
 */
export async function transcodeVideo(input, output, { ext, target, maxBytes, onProgress }) {
  const info = await probe(input, ext);
  if (info.duration > MAX_VIDEO_SECONDS) throw new PermanentError(`Videos longer than ${MAX_VIDEO_SECONDS / 60} minutes cannot be converted`);
  const short = Math.min(info.width, info.height);
  if (short <= target) throw new PermanentError(`This video is already ${short}p or smaller`);

  const args = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', '-y',
    '-protocol_whitelist', 'file', '-f', info.demuxer, '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', scaleFilter(info.width, info.height, target),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', '-threads', '2', '-f', 'mp4', output];

  await runFfmpeg(args, { output, maxBytes, duration: info.duration, onProgress });
}

/** Extracts a single JPEG frame: at `at` seconds when given (clamped to the clip), otherwise a random point in the first half. */
export async function extractVideoFrame(input, outputJpg, ext, at) {
  const info = await probe(input, ext);
  const seek = typeof at === 'number' ? Math.min(Math.max(0, at), Math.max(0, info.duration - 0.1))
    : info.duration > 1 ? Math.min(info.duration * (0.1 + Math.random() * 0.4), Math.max(0, info.duration - 0.5)) : 0;
  try {
    await run(FFMPEG, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
      '-ss', seek.toFixed(2), '-protocol_whitelist', 'file', '-f', info.demuxer, '-i', input,
      '-frames:v', '1', '-q:v', '2', outputJpg], { timeout: 30_000 });
  } catch (e) {
    if (e.code === 'ENOENT') throw e;
    throw new PermanentError('Could not extract video thumbnail');
  }
}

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

/**
 * On-demand video delivery: transcodes (and optionally resizes and trims) to MP4 (H.264/AAC) or WebM (VP9/Opus).
 * Unlike transcodeVideo this never refuses to "convert" a file that is already small, since the caller asked for a format or quality.
 * opts: { w, h, c, q, format: 'mp4'|'webm', so, du }
 */
export async function renderVideo(input, output, { ext, opts }) {
  const info = await probe(input, ext);
  if (info.duration > MAX_VIDEO_SECONDS) throw new PermanentError(`Videos longer than ${MAX_VIDEO_SECONDS / 60} minutes cannot be converted`);
  const start = Math.min(opts.so ?? 0, Math.max(0, info.duration - 0.1));
  const length = Math.min(opts.du ?? Infinity, Math.max(0.1, info.duration - start));
  const { width, height } = videoSize(info.width, info.height, opts);
  const resize = width !== info.width || height !== info.height;
  const webm = opts.format === 'webm';

  const args = ['-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', '-y',
    ...(start ? ['-ss', start.toFixed(3)] : []),
    '-protocol_whitelist', 'file', '-f', info.demuxer, '-i', input,
    ...(opts.du && length < info.duration - start + 1e-3 ? ['-t', length.toFixed(3)] : []),
    '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1',
    ...(resize ? ['-vf', `scale=${width}:${height}`] : []),
    ...(webm
      ? ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(vp9Crf(opts.q)), '-deadline', 'good', '-cpu-used', '5', '-row-mt', '1', '-pix_fmt', 'yuv420p',
        '-c:a', 'libopus', '-b:a', '96k', '-ac', '2']
      : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', String(videoCrf(opts.q)), '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart']),
    '-threads', '2', '-f', webm ? 'webm' : 'mp4', output];

  await runFfmpeg(args, { output, maxBytes: MAX_OUTPUT_BYTES, duration: length });
}
