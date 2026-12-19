import { config } from '../config/env.js';
import { STOP } from '../constants/stopWords.js';
import { LABELS, TAG_FLOOR, TAG_MARGIN } from '../constants/tagging.js';
import { cosine } from '../utils/cosine.js';
import { embedText } from './embedding.service.js';

let labelEmbeddings;

async function labels() {
  if (!labelEmbeddings) {
    const t = Date.now();
    console.log(`[tag] embedding ${LABELS.length} label prompt(s)`);
    labelEmbeddings = await Promise.all(LABELS.map(async ([tag, prompt]) => ({ tag, v: await embedText(prompt) })));
    console.log(`[tag] label prompts embedded in ${Date.now() - t}ms`);
  }
  return labelEmbeddings;
}

/** The tags that best describe an image embedding, most confident first. */
export async function tagsForImage(embedding) {
  const scored = (await labels())
    .map(({ tag, v }) => ({ tag, score: cosine(embedding, v) }))
    .sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  return scored
    .filter((s) => s.score >= TAG_FLOOR && s.score >= best - TAG_MARGIN)
    .slice(0, config.content.maxTags)
    .map((s) => s.tag);
}

/** Frequent significant words from extracted document text, used as search tags. */
export function tagsForText(text) {
  const counts = new Map();
  for (const raw of String(text || '').toLowerCase().match(/[a-z][a-z0-9+#.-]*/g) || []) {
    const w = raw.replace(/^[.-]+|[.-]+$/g, '');
    if (w.length < 3 || STOP.has(w)) continue;
    counts.set(w, (counts.get(w) || 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, config.content.maxTags)
    .map(([w]) => w);
}
