import { statSync } from 'node:fs';
import { join } from 'node:path';
import { env } from '@huggingface/transformers';
import { config } from '../config/env.js';

// Files the CLIP loader pulls from the model repo. The repo also ships a 605 MB fp32 `model.onnx`
// that this worker never fetches, so the total only counts what the loader actually needs. Exported so
// the build-time pre-download (scripts/fetch-model.mjs) verifies exactly the same set.
export const MODEL_FILES = [
  'config.json',
  'preprocessor_config.json',
  'tokenizer.json',
  'tokenizer_config.json',
  'onnx/text_model_quantized.onnx',
  'onnx/vision_model_quantized.onnx',
];

// Repo manifest (name -> bytes) is stable for the life of the process, so fetch it at most once.
let manifest = null;

async function expectedSizes(id) {
  if (manifest) return manifest;
  const res = await fetch(`https://huggingface.co/api/models/${id}?blobs=true`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`manifest ${res.status}`);
  const { siblings = [] } = await res.json();
  manifest = Object.fromEntries(siblings.map((s) => [s.rfilename, s.size]));
  return manifest;
}

const fileSize = (path) => {
  try {
    return statSync(path).size;
  } catch {
    return 0;
  }
};

/**
 * Reports how much of the CLIP model is on disk, so a slow or interrupted download can be watched
 * from outside the worker. Totals come from the HuggingFace manifest; when that is unreachable the
 * on-disk byte counts are still returned with `totalBytes: null`.
 */
export async function modelDownload() {
  const id = config.content.clipModel;
  // Where the loader actually writes, which is the only place bytes can land. It has to equal
  // config.cacheDir; a different value means embedding.service.js never applied ours, and the loader is
  // writing to its read-only default inside node_modules instead.
  const loaderCacheDir = env.cacheDir || config.cacheDir;
  const root = join(loaderCacheDir, id);
  let sizes = null;
  try {
    sizes = await expectedSizes(id);
  } catch (error) {
    console.warn(`[model] manifest unavailable (${error.message}); reporting on-disk bytes only`);
    sizes = null;
  }
  const files = MODEL_FILES.map((name) => {
    const downloaded = fileSize(join(root, name));
    const total = sizes?.[name] ?? null;
    return { path: name, downloaded, total, complete: total != null && downloaded >= total };
  });
  const downloadedBytes = files.reduce((n, f) => n + f.downloaded, 0);
  const totalBytes = sizes ? files.reduce((n, f) => n + (f.total ?? 0), 0) : null;
  return {
    model: id,
    cacheDir: root,
    // Equal values mean the loader uses the writable dir; anything else is the bug to chase.
    loaderCacheDir,
    configuredCacheDir: config.cacheDir,
    // True when the weights came from the shipped bundle, so no network fetch is expected at all.
    bundled: config.cacheDir === config.bundledModelDir,
    complete: totalBytes != null && files.every((f) => f.complete),
    downloadedBytes,
    totalBytes,
    percent: totalBytes ? Math.round((downloadedBytes / totalBytes) * 1000) / 10 : null,
    files,
  };
}
