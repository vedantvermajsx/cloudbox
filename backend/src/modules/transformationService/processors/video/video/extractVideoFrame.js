import { probe } from './probe.js';
import { run, FFMPEG } from './shared.js';
import { PermanentError } from '../../../errors.js';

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
