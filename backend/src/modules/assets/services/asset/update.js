import { owned } from './owned.js';
import { str, fail } from '../../../../shared/errors/AppError.js';
import { extensionOf } from '../../../../shared/constants/fileTypes.js';
import { newPublicId, assetRepository } from '../../repositories/asset.repository.js';
import { view } from './view.js';

/** Rename and/or change visibility. Returns the updated file view. */
export async function update(userId, id, { originalName, visibility }) {
  const a = await owned(userId, id), set = {}, unset = [];
  if (originalName !== undefined) {
    const name = str(originalName, "filename", 255);
    if (/[/\\\x00-\x1f]/.test(name) || extensionOf(name) !== a.extension) fail(400, `Keep the .${a.extension} extension and avoid slashes`);
    set.originalName = name;
  }
  const next = visibility === undefined ? a.visibility : ["public", "private"].includes(visibility) ? visibility : fail(400, "Invalid visibility");
  if (visibility !== undefined) set.visibility = next;
  // unpublishing drops the ID, so publishing again gives a new address
  if (next === "public") set.publicId = a.publicId || newPublicId();
  else unset.push("publicId");
  const updated = await assetRepository.update(userId, id, { set, unset }) || fail(404, "File not found");
  return view(updated, true, true, true);
}
