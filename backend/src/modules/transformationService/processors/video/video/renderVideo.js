import { probe } from './probe.js';
import { runFfmpeg } from './runFfmpeg.js';
import { videoSize } from './videoSize.js';
import { MAX_VIDEO_SECONDS, MAX_OUTPUT_BYTES, videoCrf, vp9Crf } from '../../../presets.js';
import { PermanentError } from '../../../errors.js';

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
