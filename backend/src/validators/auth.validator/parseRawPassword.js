export function parseRawPassword(value, maxLength = 128) {
  return typeof value === 'string' && value.length <= maxLength ? value : '';
}
