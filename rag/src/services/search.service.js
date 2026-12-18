import { aiIndexRepository } from '../repositories/aiIndex.repository.js';
import { clock } from '../utils/clock.js';
import { cosine } from '../utils/cosine.js';
import { embedText } from './embedding.service.js';

// A CLIP similarity this high means the image really is about the query, not merely the same category.
const MEANING_FLOOR = 0.18;

const wordHits = (tag, words) => words.some((w) => w.length > 2 && (tag.includes(w) || w.includes(tag)));

/**
 * How well one indexed row answers the query: a tag or the extracted text has to match the words the
 * owner typed, and on top of that an image embedding can match the meaning of the whole phrase.
 */
function scoreRow(row, { needle, words, queryEmbedding }) {
  const tags = (row.tags || []).map((t) => String(t).toLowerCase());
  let score = tags.some((tag) => wordHits(tag, words)) ? 2 : 0;
  if (row.text && String(row.text).toLowerCase().includes(needle)) score += 1.5;
  if (queryEmbedding) {
    const meaning = cosine(queryEmbedding, row.embedding);
    if (meaning >= MEANING_FLOOR) score += meaning;
  }
  return score;
}

/**
 * Ranks one owner's indexed files against a free-text query and returns the matching object ids, best
 * first. Matching mixes exact tag/text hits with CLIP meaning, so a query works both for a word that
 * appears in a file's tags and for a paraphrase that only an image embedding can recognise.
 */
export async function search(ownerId, text, limit = 60) {
  const t = clock();
  const needle = String(text || '').trim().toLowerCase();
  if (!ownerId || !needle) return [];
  const rows = await aiIndexRepository.findByOwner(ownerId);
  t.mark('find');
  if (!rows.length) return [];

  const words = needle.split(/\s+/).filter(Boolean);
  let queryEmbedding;
  try {
    queryEmbedding = await embedText(needle);
  } catch {
    queryEmbedding = null; // tags/text hits still work without the model
  }
  t.mark('embed');

  const scored = [];
  for (const row of rows) {
    const score = scoreRow(row, { needle, words, queryEmbedding });
    if (score > 0) scored.push({ id: String(row.objectId), score });
  }
  const ids = scored.sort((a, b) => b.score - a.score).slice(0, limit).map((s) => s.id);
  t.mark('score');

  console.log(`[timing] query rows=${rows.length} hits=${ids.length} ${t.summary()} total=${t.elapsed()}ms`);
  return ids;
}
