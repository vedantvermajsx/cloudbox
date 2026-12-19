import { auditLogRepository } from '../repositories/auditLog.repository.js';
let buffer = [];
const limited = new Set(); // one "429" entry per IP per flush, so floods cannot fill the log
const mask = email => typeof email === 'string' && email.includes('@') ? email.trim().slice(0, 254).replace(/^(.{0,2})[^@]*/, '$1***') : undefined;

/** Records changes, failures, downloads and shared-file access. Never bodies, codes, passwords or tokens. */
export function requestLogger(req, res, next) {
  const started = Date.now(), parts = req.originalUrl.split('?')[0].split('/');
  res.on('finish', () => {
    const status = res.statusCode, area = parts.slice(0, 3).join('/');
    const worthKeeping = req.method !== 'GET' || status >= 400 || area === '/api/shared' || parts.includes('download');
    if (req.method === 'OPTIONS' || area === '/api/health' || !worthKeeping || buffer.length >= 500) return;
    if (status === 429) { if (limited.has(req.ip)) return; limited.add(req.ip); }
    buffer.push({ at: new Date(), level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info', method: req.method,
      // the route pattern, not the raw URL, so share tokens never get stored
      path: area + (req.route && req.route.path !== '/' ? req.route.path : ''), status, ms: Date.now() - started, ip: req.ip,
      userId: req.userId, target: /^[a-f\d]{24}$/i.test(parts[3]) ? parts[3] : undefined, email: mask(req.body?.email),
      error: res.locals.error?.slice(0, 300), agent: req.headers['user-agent']?.slice(0, 200) });
  });
  next();
}
export async function flushLogs() {
  limited.clear();
  if (!buffer.length) return;
  const batch = buffer;
  buffer = [];
  await auditLogRepository.insertMany(batch).catch(e => console.error('Log write failed:', e.message));
}
setInterval(flushLogs, 2000).unref();
