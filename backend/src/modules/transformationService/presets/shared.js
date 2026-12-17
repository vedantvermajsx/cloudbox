import { join } from 'node:path';
import { tmpdir } from 'node:os';

/** Allowed targets. Images: longest side in px. Videos: shorter side in px (720 = "720p", also for portrait clips). */
export const PRESETS = { image: [640, 1280, 1920], video: [360, 480, 720, 1080] };
export const AUTO_IMAGE_VARIANTS = { micro: 64, thumb: 320 };
export const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif']; // svg and animated gif are not resized
export const VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
// Force the demuxer so a crafted file can never be sniffed as a playlist that points at other files or URLs.
export const DEMUXERS = { mp4: 'mov,mp4,m4a,3gp,3g2,mj2', mov: 'mov,mp4,m4a,3gp,3g2,mj2', webm: 'matroska,webm', mkv: 'matroska,webm', avi: 'avi' };
export const MAX_VIDEO_SECONDS = 10 * 60;
export const VIDEO_TIMEOUT_MS = 10 * 60_000;
export const IMAGE_TIMEOUT_S = 60;
export const IMAGE_MAX_PIXELS = 100_000_000;
export const MAX_OUTPUT_BYTES = 100 * 1024 ** 2;
export const MAX_ACTIVE_JOBS_PER_USER = 4; // room for every size of one file at once (the largest preset set)
export const JOB_MAX_ATTEMPTS = 2;
export const JOB_RETENTION_MS = 7 * 24 * 3600_000;
export const WORK_DIR = join(tmpdir(), 'cloudbox-processing');
