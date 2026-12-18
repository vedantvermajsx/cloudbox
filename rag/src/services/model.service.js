import { statSync } from 'node:fs';
import { join } from 'node:path';
import { env } from '@huggingface/transformers';
import { config } from '../config/env.js';

// Files the CLIP loader pulls from the model repo. The repo also ships a 605 MB fp32 `model.onnx`
// that this worker never fetches, so the total only counts what the loader actually needs.
const MODEL_FILES = [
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
  const root = join(env.cacheDir ?? '', id);
  let sizes = null;
  try {
    sizes = await expectedSizes(id);
  } catch {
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
    complete: totalBytes != null && files.every((f) => f.complete),
    downloadedBytes,
    totalBytes,
    percent: totalBytes ? Math.round((downloadedBytes / totalBytes) * 1000) / 10 : null,
    files,
  };
}
