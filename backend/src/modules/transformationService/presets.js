// Barrel: each function lives in its own file under ./presets/ . Import from here to keep existing paths working.
export { supports } from './presets/supports.js';
export { outputExtension } from './presets/outputExtension.js';
export { variantLabel } from './presets/variantLabel.js';
export { estimateJobBytes } from './presets/estimateJobBytes.js';
export { outputName } from './presets/outputName.js';
export { PRESETS, AUTO_IMAGE_VARIANTS, IMAGE_EXTS, VIDEO_EXTS, DEMUXERS, MAX_VIDEO_SECONDS, VIDEO_TIMEOUT_MS, IMAGE_TIMEOUT_S, IMAGE_MAX_PIXELS, MAX_OUTPUT_BYTES, MAX_ACTIVE_JOBS_PER_USER, JOB_MAX_ATTEMPTS, JOB_RETENTION_MS, WORK_DIR } from './presets/shared.js';
export { QUALITY_LEVELS, DEFAULT_QUALITY, imageQuality, videoCrf, vp9Crf } from './presets/quality.js';
export { DEFAULT_SELECTED, selectedPresets, settingsView, sanitizeSettings } from './presets/selection.js';
