import { str } from '../../errors/AppError.js';
import { assetRepository } from '../../repositories/asset.repository.js';
import { semanticSearch } from './semanticSearch.js';
import { view } from './view.js';

const SEMANTIC_LIMIT = 60;
const isPreviewable = (asset) => asset.category === 'image' || asset.category === 'video';

export async function list(userId, query) {
  const { search, category, sort, flagged } = query;
  const page = Math.max(1, parseInt(query.page) || 1);
  const perPage = Math.min(20, Math.max(1, parseInt(query.limit) || 20));
  const term = search ? str(search, 'search') : undefined;
  const isSemantic = query.semantic === '1' || query.semantic === 'true' || query.semantic === true;

  if (isSemantic && term) {
    const ids = await semanticSearch(userId, term, SEMANTIC_LIMIT);
    if (ids) {
      const rank = new Map(ids.map((id, index) => [id, index]));
      const matched = (await assetRepository.findByIds(userId, ids))
        .filter((asset) => !category || asset.category === category)
        .sort((first, second) => rank.get(String(first._id)) - rank.get(String(second._id)));
      const slice = matched.slice((page - 1) * perPage, page * perPage);
      return {
        items: await Promise.all(slice.map((asset) => view(asset, isPreviewable(asset), false, true))),
        pages: Math.max(1, Math.ceil(matched.length / perPage)),
        aiSearchAvailable: true,
      };
    }
  }

  const { items, total } = await assetRepository.findPage(userId, {
    search: term,
    category: category ? str(category, 'category') : undefined,
    sort,
    page,
    per: perPage,
    flagged: flagged === 'true' || flagged === true,
  });

  return {
    items: await Promise.all(items.map((asset) => view(asset, isPreviewable(asset), false, true))),
    pages: Math.ceil(total / perPage),
    ...(isSemantic && term && { aiSearchAvailable: false }),
  };
}
