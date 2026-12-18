import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
} from '@huggingface/transformers';
import sharp from 'sharp';
import { config } from '../config/env.js';
import { CLIP_SIZE } from '../constants/clip.js';
import { normalize } from '../utils/normalize.js';

// Decoded pixels are per-job only; do not let them be held between images on a long-running worker.
sharp.cache(false);

// CLIP as two towers: images and text land in the same vector space, so a text query can be compared
// against stored image embeddings. Loaded once, quantised (q8) to keep the worker in the low hundreds of MB.
let towers;

async function loadClip() {
  const id = config.content.clipModel;
  const [processor, vision, tokenizer, text] = await Promise.all([
    AutoProcessor.from_pretrained(id),
    CLIPVisionModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
    AutoTokenizer.from_pretrained(id),
    CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
  ]);
  return { processor, vision, tokenizer, text };
}

const clip = () => (towers ??= loadClip());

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
