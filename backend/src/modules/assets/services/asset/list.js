import { assetRepository } from '../../repositories/asset.repository.js';
import { str } from '../../../../shared/errors/AppError.js';
import { view } from './view.js';

/** One page of the owner's files (at most 20), with download URLs only for the types that show previews. */
export async function list(userId, query) {
  const { search, category, sort } = query;
  const page = Math.max(1, parseInt(query.page) || 1), per = Math.min(20, Math.max(1, parseInt(query.limit) || 20));
  const { items, total } = await assetRepository.findPage(userId, {
    search: search ? str(search, "search") : undefined,
    category: category ? str(category, "category") : undefined,
    sort, page, per,
  });
  return {
    items: await Promise.all(items.map(a => view(a, a.category === "image" || a.category === "video", false, true))),
    pages: Math.ceil(total / per),
  };
}
