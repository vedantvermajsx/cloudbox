import { uploadRepository } from '../../repositories/upload.repository.js';
import * as storage from '../../../storage/adapters/filebase.adapter.js';

// The presigned URL stays usable until it expires, so the reserved space stays counted until then.
// sweep() releases it afterwards.
export async function cancel(userId, id) {
  const r = await uploadRepository.findPending(userId, id);
  if (r)
    await storage.deleteObject(r.key).catch((e) => console.error(e.message));
}
