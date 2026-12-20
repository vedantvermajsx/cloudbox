import { createServer } from 'node:http';
import { config } from '../config/env.js';
import { dbReady } from '../config/db.js';
import { search } from '../services/search.service.js';
import { modelDownload } from '../services/model.service.js';
import { hasAiToken } from './auth.js';
import { readJson, send } from './http.js';

let server = null;

async function handleRequest(req, res) {
  const started = Date.now();
  const base = config.server.basePath;
  const path = req.url.split('?')[0].replace(/\/+$/, '') || '/';
  res.on('finish', () => console.log(`[http] ${req.method} ${path} -> ${res.statusCode} ${Date.now() - started}ms`));
  res.on('close', () => {
    if (!res.writableFinished) console.warn(`[http] ${req.method} ${path} aborted after ${Date.now() - started}ms`);
  });
  // Allow browser-based tools (local test pages, the web app) to call this API from another origin.
  // The endpoint is guarded by the token, so a permissive origin policy exposes nothing extra.
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-methods', 'GET, POST, OPTIONS');
  res.setHeader('access-control-allow-headers', 'content-type, x-ai-token');
  try {
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      return res.end();
    }
    if (req.method === 'GET' && path === '/') return send(res, 200, { ok: true });
    if (req.method === 'GET' && path === `${base}/health`) return send(res, 200, { ok: true, db: dbReady() });
    if (req.method === 'GET' && path === `${base}/model`) return send(res, 200, await modelDownload());
    if (!(req.method === 'POST' && path === `${base}/query`)) return send(res, 404, { error: 'not found' });

    if (!hasAiToken(req.headers['x-ai-token'])) {
      console.warn('[query] refused: missing or invalid x-ai-token');
      return send(res, 401, { error: 'unauthorized' });
    }
    if (!dbReady()) {
      console.warn('[query] not ready: mongo not connected, replying 503');
      return send(res, 503, { error: 'starting up, retry shortly' }, { 'retry-after': '2' });
    }
    const body = await readJson(req);
    const ownerId = String(body.ownerId || '');
    const text = String(body.text || '');
    const limit = Number(body.limit) || 60;
    console.log(`[query] request owner=${ownerId} text="${text.slice(0, 120)}" limit=${limit}`);
    const ids = await search(ownerId, text, limit);
    console.log(`[query] response owner=${ownerId} ids=${ids.length} elapsed=${Date.now() - started}ms`);
    return send(res, 200, { ids });
  } catch (error) {
    const status = error.status || 500;
    if (status >= 500) console.error('[query] request failed:', error);
    else console.warn(`[query] request rejected (${status}): ${error.message}`);
    return send(res, status, { error: error.message });
  }
}

export function startQueryServer() {
  const base = config.server.basePath;
  if (!config.server.token) {
    console.error('[query] AI_QUERY_TOKEN is not set: every /query request will be refused. Set the same value on the API.');
  }
  const { host, port } = config.server;
  server = createServer(handleRequest);
  return new Promise((resolve, reject) => {
    // A port clash (EADDRINUSE) is the common local failure: both AI services default to the same port.
    // Without this the process dies on an unhandled 'error' event with a raw stack trace.
    const onListenError = (error) => {
      server = null;
      reject(
        new Error(
          `query server could not listen on ${host}:${port} (${error.code || error.message}) — ` +
            'is another service already using that port?',
        ),
      );
    };
    server.once('error', onListenError);
    server.listen(port, host, () => {
      server.off('error', onListenError);
      server.on('error', (error) => console.error(`[query] server error: ${error.message}`));
      console.log(`[query] listening on http://${host}:${port}${base}/query`);
      resolve();
    });
  });
}

/** Stops the query server (used on shutdown). */
export function stopQueryServer() {
  return new Promise((resolve) => (server ? server.close(resolve) : resolve()));
}
