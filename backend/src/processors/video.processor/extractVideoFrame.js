import { PermanentError } from '../../errors/PermanentError.js';
import { execFileAsync, FFMPEG } from './config.js';
import { probe } from './probe.js';

export async function extractVideoFrame(input, outputJpg, ext, timestamp) {
  const info = await probe(input, ext);
  const seekSeconds =
    typeof timestamp === 'number'
      ? Math.min(Math.max(0, timestamp), Math.max(0, info.duration - 0.1))
      : info.duration > 1
        ? Math.min(info.duration * (0.1 + Math.random() * 0.4), Math.max(0, info.duration - 0.5))
        : 0;

  try {
    await execFileAsync(
      FFMPEG,
      [
        '-nostdin', '-hide_banner', '-loglevel', 'error', '-y',
        '-ss', seekSeconds.toFixed(2), '-protocol_whitelist', 'file', '-f', info.demuxer, '-i', input,
        '-frames:v', '1', '-q:v', '2', outputJpg,
      ],
      { timeout: 30_000 },
    );
  } catch (error) {
    if (error.code === 'ENOENT') throw error;
    throw new PermanentError('Could not extract video thumbnail');
  }
}
