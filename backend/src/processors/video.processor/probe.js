import { PermanentError } from '../../errors/PermanentError.js';
import { DEMUXERS } from '../../utils/presets.js';
import { execFileAsync, FFPROBE } from './config.js';
import { isRotated } from './isRotated.js';

export async function probe(input, ext) {
  const demuxer = DEMUXERS[ext];
  if (!demuxer) throw new PermanentError('This video type cannot be converted');

  let stdout;
  try {
    ({ stdout } = await execFileAsync(
      FFPROBE,
      ['-v', 'error', '-protocol_whitelist', 'file', '-f', demuxer, '-print_format', 'json', '-show_streams', '-show_format', input],
      { timeout: 30_000, maxBuffer: 2 * 1024 ** 2 },
    ));
  } catch (error) {
    if (error.code === 'ENOENT') throw error;
    throw new PermanentError('This video could not be read');
  }

  const info = JSON.parse(stdout);
  const videoStream = info.streams?.find((stream) => stream.codec_type === 'video' && !stream.disposition?.attached_pic);
  if (!videoStream?.width || !videoStream?.height) throw new PermanentError('No video track found');

  const swapped = isRotated(videoStream);
  return {
    width: swapped ? videoStream.height : videoStream.width,
    height: swapped ? videoStream.width : videoStream.height,
    duration: Number(info.format?.duration) || 0,
    demuxer,
  };
}
