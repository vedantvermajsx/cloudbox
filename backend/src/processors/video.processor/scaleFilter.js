export function scaleFilter(width, height, target) {
  return width < height ? `scale=${target}:-2` : `scale=-2:${target}`;
}
