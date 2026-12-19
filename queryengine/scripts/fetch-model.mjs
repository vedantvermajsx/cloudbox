// Pre-downloads the CLIP text tower into ./models so the deployment ships the weights instead of fetching
// them at boot. Run it in the build step (`npm run fetch-model`); the query engine then loads from that
// folder and never touches the network. The marker is written only after every expected file has landed,
// so an interrupted run is ignored rather than half-used.
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AutoTokenizer, CLIPTextModelWithProjection, env } from '@huggingface/transformers';
import { config } from '../src/config/env.js';
import { MODEL_FILES } from '../src/services/model.service.js';

const id = config.clipModel;
const target = config.bundledModelDir;
const root = join(target, id);

env.cacheDir = target; // transformers writes to <cacheDir>/<id>/<file>
console.log(`[fetch-model] downloading ${id} (text tower) into ${root}`);
await mkdir(target, { recursive: true });
await rm(join(target, '.complete'), { force: true }); // a stale marker must not survive a re-run

const t = Date.now();
await Promise.all([AutoTokenizer.from_pretrained(id), CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'q8' })]);

const missing = MODEL_FILES.filter((f) => !existsSync(join(root, f)));
if (missing.length) throw new Error(`download incomplete, missing: ${missing.join(', ')}`);

await writeFile(join(target, '.complete'), `${id}\n`);
console.log(`[fetch-model] done in ${Date.now() - t}ms: ${MODEL_FILES.length} file(s) in ${root}`);
