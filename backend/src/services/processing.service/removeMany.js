import { fail } from '../../errors/AppError.js';
import { processingJobRepository } from '../../repositories/processingJob.repository.js';

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export async function removeMany(userId, ids) {
  if (!Array.isArray(ids) || !ids.length || ids.length > 100) {
    fail(400, 'Send between 1 and 100 conversions');
  }

  const wanted = [...new Set(ids.map(String))];
  const valid = wanted.filter((id) => OBJECT_ID_PATTERN.test(id));
  const deleted = new Set(
    (await processingJobRepository.deleteFinishedMany(userId, valid)).map(String),
  );

  return {
    deleted: [...deleted],
    skipped: wanted.filter((id) => !deleted.has(id)),
  };
}
