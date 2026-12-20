import { PermanentError } from '../../errors/PermanentError.js';
import { MAX_VIDEO_SECONDS } from '../../utils/presets.js';
import { probe } from './probe.js';
import { runFfmpeg } from './runFfmpeg.js';
import { scaleFilter } from './scaleFilter.js';

export async function transcodeVideo(input, output, { ext, target, maxBytes, onProgress }) {
  const info = await probe(input, ext);
  if (info.duration > MAX_VIDEO_SECONDS) {
    throw new PermanentError(`Videos longer than ${MAX_VIDEO_SECONDS / 60} minutes cannot be converted`);
  }
  const shortSide = Math.min(info.width, info.height);
  if (shortSide <= target) {
    throw new PermanentError(`This video is already ${shortSide}p or smaller`);
  }

  const args = [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1', '-y',
    '-protocol_whitelist', 'file', '-f', info.demuxer, '-i', input,
    '-map', '0:v:0', '-map', '0:a:0?', '-sn', '-dn', '-map_metadata', '-1', '-map_chapters', '-1',
    '-vf', scaleFilter(info.width, info.height, target),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-movflags', '+faststart', '-threads', '2', '-f', 'mp4', output,
  ];

  await runFfmpeg(args, { output, maxBytes, duration: info.duration, onProgress });
}
