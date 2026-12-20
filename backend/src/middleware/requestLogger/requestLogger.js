import { logState } from './logState.js';
import { maskEmail } from './maskEmail.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export function requestLogger(request, response, next) {
  const startedAt = Date.now();
  const segments = request.originalUrl.split('?')[0].split('/');

  response.on('finish', () => {
    const status = response.statusCode;
    const area = segments.slice(0, 3).join('/');
    const shouldRecord =
      request.method !== 'GET' ||
      status >= 400 ||
      area === '/api/shared' ||
      segments.includes('download');

    if (request.method === 'OPTIONS' || area === '/api/health' || !shouldRecord || logState.entries.length >= 500) {
      return;
    }

    if (status === 429) {
      if (logState.rateLimitedIps.has(request.ip)) return;
      logState.rateLimitedIps.add(request.ip);
    }

    const routeSuffix = request.route && request.route.path !== '/' ? request.route.path : '';
    const level = status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info';

    logState.entries.push({
      at: new Date(),
      level,
      method: request.method,
      path: area + routeSuffix,
      status,
      ms: Date.now() - startedAt,
      ip: request.ip,
      userId: request.userId,
      target: OBJECT_ID_PATTERN.test(segments[3]) ? segments[3] : undefined,
      email: maskEmail(request.body?.email),
      error: response.locals.error?.slice(0, 300),
      agent: request.headers['user-agent']?.slice(0, 200),
    });
  });

  next();
}
