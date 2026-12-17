import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { stat } from 'node:fs/promises';
import { FFMPEG, children } from './shared.js';
import { PermanentError } from '../../../errors.js';
import { VIDEO_TIMEOUT_MS } from '../../../presets.js';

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
