import { DEFAULT_SELECTED, PRESETS } from './constants.js';
import { cleanPresets } from './cleanPresets.js';

export function selectedPresets(category, settings) {
  const chosen = settings?.[category];
  if (!Array.isArray(chosen)) return [...DEFAULT_SELECTED[category]];
  return cleanPresets(chosen, PRESETS[category] || []);
}
