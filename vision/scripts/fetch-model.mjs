// Pre-downloads the CLIP model into ./models so the deployment ships the weights instead of fetching them
// at boot. Run it in the build step (`npm run fetch-model`); the worker then loads from that folder and
// never touches the network. It exists because a host whose egress cannot reach HuggingFace's blob CDN
// simply hangs on the fetch, so the cache stays empty and every cold start starts over.
//
// The marker file is written only after every expected file has landed, and the worker only trusts the
// bundle when it sees that marker — so an interrupted run is ignored rather than half-used.
import { existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  env,
} from '@huggingface/transformers';
import { config } from '../src/config/env.js';
import { MODEL_FILES } from '../src/services/model.service.js';

const id = config.content.clipModel;
const target = config.bundledModelDir;
const root = join(target, id);

env.cacheDir = target; // transformers writes to <cacheDir>/<id>/<file>
console.log(`[fetch-model] downloading ${id} into ${root}`);
await mkdir(target, { recursive: true });
await rm(join(target, '.complete'), { force: true }); // a stale marker must not survive a re-run

const t = Date.now();
await Promise.all([
  AutoProcessor.from_pretrained(id),
  CLIPVisionModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
  AutoTokenizer.from_pretrained(id),
  CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
]);

const missing = MODEL_FILES.filter((f) => !existsSync(join(root, f)));
if (missing.length) throw new Error(`download incomplete, missing: ${missing.join(', ')}`);

await writeFile(join(target, '.complete'), `${id}\n`);
console.log(`[fetch-model] done in ${Date.now() - t}ms: ${MODEL_FILES.length} file(s) in ${root}`);
