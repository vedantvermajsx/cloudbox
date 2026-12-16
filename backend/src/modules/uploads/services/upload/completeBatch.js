import { fail } from '../../../../shared/errors/AppError.js';
import { complete } from './complete.js';

export async function completeBatch(userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 20)
    fail(400, "Send between 1 and 20 uploads");
  return Promise.all(
    ids.map((id) =>
      complete(userId, String(id)).then(
        (assetId) => ({ uploadId: id, assetId }),
        (e) => ({ uploadId: id, error: e.status ? e.message : "Could not finish upload" }),
      ),
    ),
  );
}
