export function decodePayload(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 4096) return null;
  try {
    return JSON.parse(Buffer.from(value, 'base64').toString('utf8'));
  } catch {
    return null;
  }
}
