import { createServer } from 'node:http';
import { config } from '../config/env.js';
import { aiQueue } from '../queue/jobs.js';
import { search } from '../services/search.service.js';
import { modelDownload } from '../services/model.service.js';
import { hasAiToken } from './auth.js';
import { readJson, send } from './http.js';

let server = null;

/**
 * The whole HTTP surface, and the only contract between the API and this worker: the API asks "which of
 * my files match this text?" and gets back object ids, which it hydrates into the shape the client sees.
 * `GET /queue` reports what the AI queue is doing right now (running jobs, a capped list of waiting ones).
 * `GET /model` reports how much of the CLIP model has been downloaded to disk.
 * Every request must carry the shared AI_QUERY_TOKEN, so the API stays the only caller. `/health` is the
 * one exception — the host's health probe has to reach it without a header, and it reveals nothing.
 */
async function handleRequest(req, res) {
  const base = config.server.basePath;
  const path = req.url.split('?')[0].replace(/\/+$/, '') || '/';
  if (req.method === 'GET' && path === `${base}/health`) return send(res, 200, { ok: true });
  const isQuery = req.method === 'POST' && path === `${base}/query`;
  const isQueue = req.method === 'GET' && path === `${base}/queue`;
  const isModel = req.method === 'GET' && path === `${base}/model`;
  if (!isQuery && !isQueue && !isModel) return send(res, 404, { error: 'not found' });
  if (!hasAiToken(req.headers['x-ai-token'])) return send(res, 401, { error: 'unauthorized' });
  if (isModel) return send(res, 200, await modelDownload());
  if (isQueue) {
    const { pending, ...rest } = aiQueue.snapshot();
    return send(res, 200, { ...rest, pendingCount: pending.length, pending: pending.slice(0, 50) });
  }
  try {
    const body = await readJson(req);
    const ids = await search(String(body.ownerId || ''), String(body.text || ''), Number(body.limit) || 60);
    send(res, 200, { ids });
  } catch (error) {
    send(res, 400, { error: error.message });
  }
}

/** Starts the query server. Resolves once it is listening. */
export function startQueryServer() {
  const base = config.server.basePath;
  if (!config.server.token) {
    console.error('[worker] AI_QUERY_TOKEN is not set: every /query request will be refused. Set the same value on the API.');
  }
  server = createServer(handleRequest);
  return new Promise((resolve) => {
    server.listen(config.server.port, config.server.host, () => {
      console.log(`[worker] query server listening on http://${config.server.host}:${config.server.port}${base}/query`);
      resolve();
    });
  });
}

/** Stops the query server (used on shutdown). */
export function stopQueryServer() {
  return new Promise((resolve) => (server ? server.close(resolve) : resolve()));
}
