export function cleanPresets(list, allowed) {
  return [...new Set(list.filter((value) => allowed.includes(value)))].sort((first, second) => first - second);
}
