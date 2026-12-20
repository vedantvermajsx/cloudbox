import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
  env,
} from '@huggingface/transformers';
import sharp from 'sharp';
import { config } from '../config/env.js';
import { CLIP_SIZE } from '../constants/clip.js';
import { normalize } from '../utils/normalize.js';

// The deployment filesystem is read-only, so the loader must not fall back to its node_modules cache.
env.cacheDir = config.cacheDir;

// Decoded pixels are per-job only; do not let them be held between images on a long-running worker.
sharp.cache(false);

// CLIP as two towers: images and text land in the same vector space, so a text query can be compared
// against stored image embeddings. Loaded once, quantised (q8) to keep the worker in the low hundreds of MB.
let towers;

async function loadClip() {
  const id = config.content.clipModel;
  const t = Date.now();
  console.log(`[model] loading CLIP ${id} from ${env.cacheDir}`);
  const [processor, vision, tokenizer, text] = await Promise.all([
    AutoProcessor.from_pretrained(id),
    CLIPVisionModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
    AutoTokenizer.from_pretrained(id),
    CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
  ]);
  console.log(`[model] CLIP ${id} loaded in ${Date.now() - t}ms`);
  return { processor, vision, tokenizer, text };
}

const clip = () => {
  // A failed load must not be cached: otherwise every later call re-throws the same error until restart.
  towers ??= loadClip().catch((error) => {
    towers = undefined;
    // The weights are missing or unreachable — an environment problem, not a bad file. Callers must let
    // the job retry instead of treating it as "this asset cannot be read", which would drop it from the
    // index for good.
    error.retryable = true;
    throw error;
  });
  return towers;
};

/** Loads the CLIP towers up front so a cold start does not make the first query wait for the model. */
export function warmEmbedding() {
  return clip();
}

// sharp decodes through libvips (shrink-on-load for JPEG), then CLIP gets the same 224 px centre crop it
// would have made anyway. `limitInputPixels` refuses a canvas larger than the cap before any pixels are
// decoded, so a decompression bomb (a tiny file describing a gigapixel bitmap) is rejected outright.
const clipInput = (path) =>
  sharp(path, { limitInputPixels: config.content.maxPixels })
    .resize(CLIP_SIZE, CLIP_SIZE, { fit: 'cover' })
    .jpeg({ quality: 90 })
    .toBuffer();

/** Embed an image file into the CLIP space. */
export async function embedImage(path) {
  const { processor, vision } = await clip();
  const image = await RawImage.fromBlob(new Blob([await clipInput(path)]));
  const inputs = await processor(image);
  const { image_embeds: embeds } = await vision(inputs);
  return normalize(Array.from(embeds.data));
}

/** Embed a piece of text into the same CLIP space, so it can be compared against stored image vectors. */
export async function embedText(text) {
  const { tokenizer, text: model } = await clip();
  const inputs = tokenizer([String(text)], { padding: true, truncation: true, max_length: 77 });
  const { text_embeds: embeds } = await model(inputs);
  return normalize(Array.from(embeds.data));
}
