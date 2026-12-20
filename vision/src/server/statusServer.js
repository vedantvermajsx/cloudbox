import { createServer } from 'node:http';
import { config } from '../config/env.js';
import { aiQueue } from '../queue/jobs.js';
import { modelDownload } from '../services/model.service.js';
import { send } from './http.js';

let server = null;

/**
 * Read-only status surface for the host and dashboards. The vision indexer serves no queries: the API
 * asks the query engine (../queryengine) which files match a text, and this process only keeps the
 * search index in MongoDB up to date.
 *   GET /            liveness probe (hosts usually target the root)
 *   GET <base>/health  same, under the base path
 *   GET <base>/queue   what the AI queue is doing right now
 *   GET <base>/model   how much of the CLIP model is on disk
 */
async function handleRequest(req, res) {
  const started = Date.now();
  const base = config.server.basePath;
  const path = req.url.split('?')[0].replace(/\/+$/, '') || '/';
  res.on('finish', () => console.log(`[http] ${req.method} ${path} -> ${res.statusCode} ${Date.now() - started}ms`));
  try {
    if (req.method !== 'GET') return send(res, 404, { error: 'not found' });
    if (path === '/' || path === `${base}/health`) return send(res, 200, { ok: true, service: 'vision' });
    if (path === `${base}/queue`) {
      const { pending, ...rest } = aiQueue.snapshot();
      return send(res, 200, { ...rest, pendingCount: pending.length, pending: pending.slice(0, 50) });
    }
    if (path === `${base}/model`) return send(res, 200, await modelDownload());
    return send(res, 404, { error: 'not found' });
  } catch (error) {
    console.error('[http] status request failed:', error);
    return send(res, 500, { error: error.message });
  }
}

/** Starts the status server. Resolves once it is listening. */
export function startStatusServer() {
  const { host, port, basePath } = config.server;
  server = createServer(handleRequest);
  return new Promise((resolve, reject) => {
    // A port clash (EADDRINUSE) is the common local failure: both AI services default to the same port.
    // Without this the process dies on an unhandled 'error' event with a raw stack trace.
    const onListenError = (error) => {
      server = null;
      reject(
        new Error(
          `status server could not listen on ${host}:${port} (${error.code || error.message}) — ` +
            'is another service already using that port?',
        ),
      );
    };
    server.once('error', onListenError);
    server.listen(port, host, () => {
      server.off('error', onListenError);
      server.on('error', (error) => console.error(`[worker] status server error: ${error.message}`));
      console.log(`[worker] status server listening on http://${host}:${port}${basePath}`);
      resolve();
    });
  });
}

/** Stops the status server (used on shutdown). */
export function stopStatusServer() {
  return new Promise((resolve) => (server ? server.close(resolve) : resolve()));
}
