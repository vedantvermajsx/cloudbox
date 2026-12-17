/** Builds the scale filter. "720" always means the shorter side, so portrait clips become 720x1280. */
export const scaleFilter = (width, height, target) => (width < height ? `scale=${target}:-2` : `scale=-2:${target}`);
