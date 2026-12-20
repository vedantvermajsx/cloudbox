export function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return undefined;
  return email.trim().slice(0, 254).replace(/^(.{0,2})[^@]*/, '$1***');
}
