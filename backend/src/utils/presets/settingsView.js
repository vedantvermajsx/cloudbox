import { DEFAULT_SELECTED, PRESETS } from './constants.js';
import { cleanPresets } from './cleanPresets.js';

export function settingsView(settings) {
  return {
    image: Array.isArray(settings?.image) ? cleanPresets(settings.image, PRESETS.image) : [...DEFAULT_SELECTED.image],
    video: Array.isArray(settings?.video) ? cleanPresets(settings.video, PRESETS.video) : [...DEFAULT_SELECTED.video],
    aiContentAccess: settings?.aiContentAccess === true,
  };
}
