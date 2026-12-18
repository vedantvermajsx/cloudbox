import { PRESETS } from './shared.js';

/** What a brand-new user gets: the smallest size of each kind. Everything else is opt-in from Settings. */
export const DEFAULT_SELECTED = { image: [PRESETS.image[0]], video: [PRESETS.video[0]] };

const clean = (list, allowed) => [...new Set(list.filter(n => allowed.includes(n)))].sort((a, b) => a - b);

/** The presets a user asked for. A missing list means the default; an explicit (even empty) list is honored as-is. */
export function selectedPresets(category, settings) {
  const chosen = settings?.[category];
  if (!Array.isArray(chosen)) return [...DEFAULT_SELECTED[category]];
  return clean(chosen, PRESETS[category] || []);
}

/** The user's media settings with defaults filled in, ready to send to the client. */
export function settingsView(settings) {
  return {
    image: Array.isArray(settings?.image) ? clean(settings.image, PRESETS.image) : [...DEFAULT_SELECTED.image],
    video: Array.isArray(settings?.video) ? clean(settings.video, PRESETS.video) : [...DEFAULT_SELECTED.video],
    // Opt-in, off by default. Only true when the user explicitly enabled content analysis.
    aiContentAccess: settings?.aiContentAccess === true,
  };
}

/** Keeps only known presets from an incoming update. Only the categories present in the body are returned. */
export function sanitizeSettings(input = {}) {
  const out = {};
  for (const category of Object.keys(PRESETS)) {
    if (Array.isArray(input[category])) out[category] = clean(input[category], PRESETS[category]);
  }
  if (typeof input.aiContentAccess === 'boolean') out.aiContentAccess = input.aiContentAccess;
  return out;
}
