import { fail } from '../../errors/AppError.js';
import { complete } from './complete.js';

export async function completeBatch(userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 20) {
    fail(400, 'Send between 1 and 20 uploads');
  }

  return Promise.all(
    ids.map((id) =>
      complete(userId, String(id)).then(
        (asset) => ({ uploadId: id, asset }),
        (error) => ({ uploadId: id, error: error.status ? error.message : 'Could not finish upload' }),
      ),
    ),
  );
}
