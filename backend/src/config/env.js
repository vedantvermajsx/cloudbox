import { existsSync } from 'node:fs';

if (!process.env.MONGODB_URI && typeof process.loadEnvFile === 'function') {
  const envPath = new URL('../../.env', import.meta.url);
  if (existsSync(envPath)) process.loadEnvFile(envPath);
}

const rawEnv = process.env;
export const prod = rawEnv.NODE_ENV !== 'development' && rawEnv.NODE_ENV !== 'test';

const requiredKeys = [
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  ...(prod
    ? [
        'CLIENT_URL',
        'TRUST_PROXY',
        'EMAILJS_SERVICE_ID',
        'EMAILJS_PUBLIC_KEY',
        'EMAILJS_PRIVATE_KEY',
        'ALTCHA_HMAC_SECRET',
        'FILEBASE_ACCESS_KEY',
        'FILEBASE_SECRET_KEY',
        'FILEBASE_BUCKET',
      ]
    : []),
];

const missingKeys = requiredKeys.filter((key) => !rawEnv[key]);

if (
  prod &&
  !rawEnv.EMAILJS_TEMPLATE_ID &&
  (!rawEnv.EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID || !rawEnv.EMAILJS_PASS_RESET_TEMPLATE_ID)
) {
  missingKeys.push('EMAILJS_ACCOUNT_CONFIRMATION_TEMPLATE_ID', 'EMAILJS_PASS_RESET_TEMPLATE_ID');
}

if (missingKeys.length) {
  throw new Error(`Missing environment variables: ${missingKeys.join(', ')}`);
}

if (
  prod &&
  (rawEnv.JWT_ACCESS_SECRET.length < 32 ||
    rawEnv.JWT_REFRESH_SECRET.length < 32 ||
    rawEnv.JWT_ACCESS_SECRET === rawEnv.JWT_REFRESH_SECRET)
) {
  throw new Error('JWT secrets must be different and at least 32 characters');
}

if (prod && rawEnv.OTP_SECRET && rawEnv.OTP_SECRET.length < 32) {
  throw new Error('OTP_SECRET must be at least 32 characters when set');
}

if (rawEnv.TRUST_PROXY && !/^[0-5]$/.test(rawEnv.TRUST_PROXY)) {
  throw new Error('TRUST_PROXY must be a whole number from 0 to 5');
}

const clientUrl = (rawEnv.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
const apiUrl = (rawEnv.API_URL || clientUrl).replace(/\/$/, '');
const aiQueryUrl = (rawEnv.AI_QUERY_URL || 'http://127.0.0.1:4100').replace(/\/$/, '');

export const env = {
  ...rawEnv,
  PORT: rawEnv.PORT || 3000,
  CLIENT_URL: clientUrl,
  API_URL: apiUrl,
  TRUST_PROXY: Number(rawEnv.TRUST_PROXY || 0),
  AI_QUERY_URL: aiQueryUrl,
  AI_QUERY_TOKEN: rawEnv.AI_QUERY_TOKEN,
  AI_QUERY_TIMEOUT_MS: Number(rawEnv.AI_QUERY_TIMEOUT_MS || 5000),
};
