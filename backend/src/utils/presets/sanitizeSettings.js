import { PRESETS } from './constants.js';
import { cleanPresets } from './cleanPresets.js';

export function sanitizeSettings(input = {}) {
  const sanitized = {};
  for (const category of Object.keys(PRESETS)) {
    if (Array.isArray(input[category])) {
      sanitized[category] = cleanPresets(input[category], PRESETS[category]);
    }
  }
  if (typeof input.aiContentAccess === 'boolean') {
    sanitized.aiContentAccess = input.aiContentAccess;
  }
  return sanitized;
}
