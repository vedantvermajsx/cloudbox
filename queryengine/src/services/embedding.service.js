import { AutoTokenizer, CLIPTextModelWithProjection, env } from '@huggingface/transformers';
import { config } from '../config/env.js';
import { normalize } from '../utils/normalize.js';

// The deployment filesystem may be read-only, so the loader must not fall back to its node_modules cache.
env.cacheDir = config.cacheDir;

// Text tower only (q8): this process never embeds images, so the vision tower, the image processor and
// sharp are never loaded here. Images and text land in the same CLIP space, so a text vector made here is
// comparable with the image vectors the vision indexer stores — provided both use the same model id.
let tower;

async function loadText() {
  const id = config.clipModel;
  const t = Date.now();
  console.log(`[model] loading CLIP text tower ${id} from ${env.cacheDir}`);
  const [tokenizer, text] = await Promise.all([
    AutoTokenizer.from_pretrained(id),
    CLIPTextModelWithProjection.from_pretrained(id, { dtype: 'q8' }),
  ]);
  console.log(`[model] CLIP text tower loaded in ${Date.now() - t}ms`);
  return { tokenizer, text };
}

const load = () => {
  // A failed load must not be cached: otherwise every later query re-throws the same error until restart.
  tower ??= loadText().catch((error) => {
    tower = undefined;
    throw error;
  });
  return tower;
};

/** Embed a piece of text into the CLIP space, to compare against stored image vectors. Loads the tower on first use. */
export async function embedText(text) {
  const t = Date.now();
  const s = String(text);
  const cold = !tower;
  const { tokenizer, text: model } = await load();
  const inputs = tokenizer([s], { padding: true, truncation: true, max_length: 77 });
  const tokens = inputs.input_ids?.dims?.[1] ?? inputs.input_ids?.data?.length ?? 0;
  const { text_embeds: embeds } = await model(inputs);
  const vector = normalize(Array.from(embeds.data));
  const preview = vector.slice(0, 4).map((x) => x.toFixed(4)).join(', ');
  console.log(
    `[search] embed text="${s}" chars=${s.length} tokens=${tokens} dim=${vector.length} ` +
      `cold=${cold} preview=[${preview}, ...] elapsed=${Date.now() - t}ms`,
  );
  return vector;
}
