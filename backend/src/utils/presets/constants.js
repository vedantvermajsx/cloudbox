import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const PRESETS = { image: [640, 1280, 1920], video: [360, 480, 720, 1080] };
export const AUTO_IMAGE_VARIANTS = { micro: 64, thumb: 320 };
export const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'avif'];
export const VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv', 'avi'];
export const DEMUXERS = {
  mp4: 'mov,mp4,m4a,3gp,3g2,mj2',
  mov: 'mov,mp4,m4a,3gp,3g2,mj2',
  webm: 'matroska,webm',
  mkv: 'matroska,webm',
  avi: 'avi',
};
export const MAX_VIDEO_SECONDS = 10 * 60;
export const VIDEO_TIMEOUT_MS = 10 * 60_000;
export const IMAGE_TIMEOUT_S = 60;
export const IMAGE_MAX_PIXELS = 100_000_000;
export const MAX_OUTPUT_BYTES = 100 * 1024 ** 2;
export const MAX_ACTIVE_JOBS_PER_USER = 4;
export const JOB_MAX_ATTEMPTS = 2;
export const JOB_RETENTION_MS = 7 * 24 * 3_600_000;
export const WORK_DIR = join(tmpdir(), 'cloudbox-processing');
export const QUALITY_LEVELS = { eco: 55, low: 65, good: 78, best: 88 };
export const DEFAULT_QUALITY = 'good';
export const DEFAULT_SELECTED = { image: [PRESETS.image[0]], video: [PRESETS.video[0]] };
