import { assetRepository } from '../../repositories/asset.repository.js';
import { str } from '../../../../shared/errors/AppError.js';
import { view } from './view.js';
import { semanticSearch } from './semanticSearch.js';

// How many ranked ids meaning search returns at most; the page is sliced out of these afterwards.
const SEMANTIC_LIMIT = 60;

const isPreviewable = (a) => a.category === 'image' || a.category === 'video';

/**
 * One page of the owner's files (at most 20), with download URLs only for the types that show previews.
 *
 * With `semantic=1` the text is treated as a meaning query: the AI worker ranks the owner's indexed
 * files and only those ids are fetched. `aiSearchAvailable` reports whether that happened, so the client
 * can tell the owner when it fell back to a plain name search (content analysis off, or worker down).
 */
export async function list(userId, query) {
  const { search, category, sort, flagged } = query;
  const page = Math.max(1, parseInt(query.page) || 1), per = Math.min(20, Math.max(1, parseInt(query.limit) || 20));
  const term = search ? str(search, "search") : undefined;
  const semantic = query.semantic === '1' || query.semantic === 'true' || query.semantic === true;

  if (semantic && term) {
    const ids = await semanticSearch(userId, term, SEMANTIC_LIMIT);
    if (ids) {
      const order = new Map(ids.map((id, i) => [id, i]));
      const matched = (await assetRepository.findByIds(userId, ids))
        .filter(a => !category || a.category === category)
        .sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
      const slice = matched.slice((page - 1) * per, page * per);
      return {
        items: await Promise.all(slice.map(a => view(a, isPreviewable(a), false, true))),
        pages: Math.max(1, Math.ceil(matched.length / per)),
        aiSearchAvailable: true,
      };
    }
  }

  const { items, total } = await assetRepository.findPage(userId, {
    search: term,
    category: category ? str(category, "category") : undefined,
    sort, page, per,
    // "Flagged for review" filter: only the safety flag, never auto-deleted by the server.
    flagged: flagged === "true" || flagged === true,
  });
  return {
    items: await Promise.all(items.map(a => view(a, isPreviewable(a), false, true))),
    pages: Math.ceil(total / per),
    ...(semantic && term && { aiSearchAvailable: false }),
  };
}
