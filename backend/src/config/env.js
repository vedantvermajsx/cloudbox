import { existsSync } from 'node:fs';
if (!process.env.MONGODB_URI && typeof process.loadEnvFile === 'function') {
  const envPath = new URL('../../.env', import.meta.url);
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}
const e = process.env;
export const prod = e.NODE_ENV !== 'development' && e.NODE_ENV !== 'test';
const missing = ['MONGODB_URI', 'JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET',
  ...(prod ? ['CLIENT_URL', 'TRUST_PROXY', 'EMAILJS_SERVICE_ID', 'EMAILJS_PUBLIC_KEY', 'EMAILJS_PRIVATE_KEY', 'TURNSTILE_SECRET_KEY', 'FILEBASE_ACCESS_KEY', 'FILEBASE_SECRET_KEY', 'FILEBASE_BUCKET'] : [])].filter(k => !e[k]);
if (prod && !e.EMAILJS_TEMPLATE_ID && (!e.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID || !e.EMAILJS_PASS_RESET_TEMPLATE_ID)) {
  missing.push('EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID', 'EMAILJS_PASS_RESET_TEMPLATE_ID');
}
if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')}`);
if (prod && (e.JWT_ACCESS_SECRET.length < 32 || e.JWT_REFRESH_SECRET.length < 32 || e.JWT_ACCESS_SECRET === e.JWT_REFRESH_SECRET))
  throw new Error('JWT secrets must be different and at least 32 characters');
if (prod && e.OTP_SECRET && e.OTP_SECRET.length < 32)
  throw new Error('OTP_SECRET must be at least 32 characters when set');
// the number of proxies in front of the app; anything else would let clients fake their IP
if (e.TRUST_PROXY && !/^[0-5]$/.test(e.TRUST_PROXY)) throw new Error('TRUST_PROXY must be a whole number from 0 to 5');
const clientUrl = (e.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const parsedHostnames = (e.TURNSTILE_HOSTNAMES || '').split(',').map(h => h.trim()).filter(Boolean);
const clientHost = new URL(clientUrl).hostname;
const turnstileHostnames = parsedHostnames.length ? parsedHostnames : (!prod && clientHost === 'localhost' ? ['localhost', '127.0.0.1'] : [clientHost]);
export const env = { ...e, PORT: e.PORT || 3000, CLIENT_URL: clientUrl, TRUST_PROXY: Number(e.TRUST_PROXY || 0), TURNSTILE_HOSTNAMES: turnstileHostnames };
