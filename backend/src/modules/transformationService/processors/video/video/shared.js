import { promisify } from 'node:util';
import { execFile } from 'node:child_process';

export const run = promisify(execFile);
export const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
export const FFPROBE = process.env.FFPROBE_PATH || 'ffprobe';
export const children = new Set();
// a crashing or restarting API must not leave encoders running
process.on('exit', () => { for (const c of children) c.kill('SIGKILL'); });
