import { spawn } from 'node:child_process';
import { stat } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { PermanentError } from '../../errors/PermanentError.js';
import { VIDEO_TIMEOUT_MS } from '../../utils/presets.js';
import { activeChildren, FFMPEG } from './config.js';

export function runFfmpeg(
  args,
  {
    output,
    maxBytes,
    duration,
    onProgress,
    timeoutMs = VIDEO_TIMEOUT_MS,
    tooLong = 'Conversion took too long',
    tooBig = 'The converted video would be too large',
  },
) {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    activeChildren.add(child);

    let stderr = '';
    let abortError = null;
    let lastCheckAt = 0;

    const stop = (error) => {
      abortError ??= error;
      child.kill('SIGKILL');
    };

    const timer = setTimeout(() => stop(new PermanentError(tooLong)), timeoutMs);
    child.stderr.on('data', (chunk) => {
      stderr = (stderr + chunk).slice(-2000);
    });

    createInterface({ input: child.stdout }).on('line', async (line) => {
      const match = /^out_time_us=(\d+)/.exec(line);
      if (!match || Date.now() - lastCheckAt < 1000) return;

      lastCheckAt = Date.now();
      if (duration) {
        onProgress?.(Math.min(99, Math.round(Number(match[1]) / (duration * 10_000))));
      }
      const size = await stat(output).then((stats) => stats.size, () => 0);
      if (size > maxBytes) stop(new PermanentError(tooBig));
    });

    child.on('error', (error) => {
      clearTimeout(timer);
      activeChildren.delete(child);
      reject(error);
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      activeChildren.delete(child);
      if (abortError) return reject(abortError);
      if (code === 0) return resolve();
      reject(new Error(`ffmpeg exited with ${code}: ${stderr.trim()}`));
    });
  });
}
