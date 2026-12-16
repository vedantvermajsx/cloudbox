import { DEMUXERS } from '../../../presets.js';
import { PermanentError } from '../../../errors.js';
import { run, FFPROBE } from './shared.js';
import { rotated } from './rotated.js';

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
