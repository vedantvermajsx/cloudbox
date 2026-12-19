import { config } from '../config/env.js';
import { aiIndexRepository } from '../repositories/aiIndex.repository.js';
import { clock } from '../utils/clock.js';
import { cosine } from '../utils/cosine.js';
import { embedText } from './embedding.service.js';

const { confidence, gap, cacheMs, cacheOwners } = config.search;

// Short-lived per-owner copy of the index rows: a warm instance skips the MongoDB read (the slowest part of
// a query). Bounded by owner count so a busy instance cannot hold every library in memory.
const cache = new Map();
async function rowsFor(ownerId) {
  if (cacheMs > 0) {
    const hit = cache.get(ownerId);
    if (hit && Date.now() - hit.at < cacheMs) {
      console.log(`[search] index cache hit owner=${ownerId} rows=${hit.rows.length} age=${Date.now() - hit.at}ms`);
      return hit.rows;
    }
    console.log(`[search] index cache miss owner=${ownerId} (ttl=${cacheMs}ms)`);
  }
  const rows = await aiIndexRepository.findByOwner(ownerId);
  if (cacheMs > 0) {
    cache.delete(ownerId);
    cache.set(ownerId, { at: Date.now(), rows });
    while (cache.size > cacheOwners) cache.delete(cache.keys().next().value);
  }
  return rows;
}

// Tags are short labels; a query is a handful of words. A hit needs a real word overlap — the same word,
// one as a whole word of the other ("art" vs "anime art"), or a shared stem of at least STEM letters
// ("sword"/"swords", "bird"/"birds"). Bare substring matching was too loose: "car" matched "cartoon".
const STEM = 4;
// Longer words also tolerate a misspelling ("worrior"/"warrior"). Short words must not: at four or five
// letters a single wrong character is most of the word, so a fuzzy rule would fuse "bear" with "beer".
const FUZZY = 6;
const FUZZY_RATIO = 0.7;

function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    for (let j = 1; j <= b.length; j++) {
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = curr;
  }
  return prev[b.length];
}

function wordHits(tag, words) {
  const tagWords = tag.split(/[^a-z0-9]+/);
  return words.some((w) => {
    if (tagWords.includes(w)) return true;
    if (w.length < STEM || tag.length < STEM) return false;
    let i = 0;
    while (i < w.length && i < tag.length && w[i] === tag[i]) i++;
    if (i >= STEM) return true;
    if (Math.min(w.length, tag.length) < FUZZY) return false;
    return 1 - editDistance(w, tag) / Math.max(w.length, tag.length) >= FUZZY_RATIO;
  });
}

/**
 * Two independent signals for one indexed row. `lexeme` is a real hit on its own: a tag or the extracted
 * text contains a word the owner typed. `meaning` is the CLIP cosine between the query and the row's image
 * embedding (-1 when either side is missing).
 */
function measure(row, { needle, words, queryEmbedding }) {
  const tags = (row.tags || []).map((t) => String(t).toLowerCase());
  const lexeme =
    tags.some((tag) => wordHits(tag, words)) ||
    (row.text ? String(row.text).toLowerCase().includes(needle) : false);
  const meaning = queryEmbedding ? cosine(queryEmbedding, row.embedding) : -1;
  return { lexeme, meaning };
}

/**
 * Ranks one owner's indexed files against a free-text query and returns the matching object ids, best
 * first. A row matches outright when a tag or the text contains a typed word (a lexeme hit). Otherwise it
 * can only match by meaning, and that counts only when the whole set has a confident best match: the top
 * CLIP cosine must reach `confidence`, and the kept rows are those within `gap` of it. Photographs cluster
 * in a narrow cosine band (a nonsense query still tops out near 0.24), so the confidence gate — not a
 * per-row floor — is what stops almost the whole library from coming back.
 */
export async function search(ownerId, text, limit = 60) {
  const t = clock();
  const needle = String(text || '').trim().toLowerCase();
  console.log(`[search] query owner=${ownerId} text="${needle}" limit=${limit}`);
  if (!ownerId || !needle) {
    console.log(`[search] skipped: ${!ownerId ? 'missing ownerId' : 'empty query'}`);
    return [];
  }
  const rows = await rowsFor(ownerId);
  t.mark('find');
  if (!rows.length) {
    console.log(`[search] no indexed rows for owner=${ownerId}, returning empty`);
    return [];
  }

  const words = needle.split(/\s+/).filter(Boolean);
  console.log(`[search] words=[${words.join(', ')}] candidates=${rows.length}`);
  let queryEmbedding;
  try {
    queryEmbedding = await embedText(needle);
  } catch (error) {
    // Without the model this still works, just lexeme-only — worth a line, because it silently turns
    // "search by meaning" into "search by name" for every query.
    console.warn(`[search] query embedding failed, falling back to lexeme-only: ${error.message}`);
    queryEmbedding = null;
  }
  t.mark('embed');
  console.log(`[search] meaning signal ${queryEmbedding ? `ready (dim=${queryEmbedding.length})` : 'unavailable, lexeme-only'}`);

  const scored = rows.map((row) => ({ id: String(row.objectId), ...measure(row, { needle, words, queryEmbedding }) }));
  const bestMeaning = scored.reduce((m, s) => (s.meaning > m ? s.meaning : m), -1);
  const confident = bestMeaning >= confidence;
  const cutoff = bestMeaning - gap;
  const hits = scored.filter((s) => s.lexeme || (confident && s.meaning >= cutoff));
  hits.sort((a, b) => Number(b.lexeme) - Number(a.lexeme) || b.meaning - a.meaning);
  const ids = hits.slice(0, limit).map((s) => s.id);
  t.mark('score');

  const lexemeHits = scored.filter((x) => x.lexeme).length;
  console.log(
    `[search] scored=${scored.length} best=${bestMeaning.toFixed(4)} confidence=${confidence} confident=${confident} ` +
      `cutoff=${cutoff.toFixed(4)} lexemeHits=${lexemeHits} hits=${hits.length} kept=${ids.length}`,
  );
  console.log(
    `[timing] query rows=${rows.length} hits=${ids.length} lexeme=${lexemeHits} best=${bestMeaning.toFixed(3)} ` +
      `confident=${confident} ${t.summary()} total=${t.elapsed()}ms`,
  );
  console.log(`[search] ids(${ids.length})=[${ids.slice(0, 10).join(', ')}${ids.length > 10 ? ', ...' : ''}]`);
  return ids;
}
