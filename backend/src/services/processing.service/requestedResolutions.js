export function requestedResolutions(resolutions, resolution) {
  const list = Array.isArray(resolutions) ? resolutions : resolution != null ? [resolution] : [];
  return [...new Set(list)];
}
