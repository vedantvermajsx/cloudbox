import { probe } from './probe.js';
import { MAX_VIDEO_SECONDS } from '../../../presets.js';
import { PermanentError } from '../../../errors.js';
import { scaleFilter } from './scaleFilter.js';
import { runFfmpeg } from './runFfmpeg.js';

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
