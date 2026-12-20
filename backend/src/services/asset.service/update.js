import { extensionOf } from '../../constants/fileTypes.js';
import { fail, str } from '../../errors/AppError.js';
import { assetRepository, newPublicId } from '../../repositories/asset.repository.js';
import { owned } from './owned.js';
import { view } from './view.js';

export async function update(userId, id, { originalName, visibility }) {
  const asset = await owned(userId, id);
  const setFields = {};
  const unsetFields = [];

  if (originalName !== undefined) {
    const name = str(originalName, 'filename', 255);
    if (/[/\\\x00-\x1f]/.test(name) || extensionOf(name) !== asset.extension) {
      fail(400, `Keep the .${asset.extension} extension and avoid slashes`);
    }
    setFields.originalName = name;
  }

  const nextVisibility =
    visibility === undefined
      ? asset.visibility
      : ['public', 'private'].includes(visibility)
        ? visibility
        : fail(400, 'Invalid visibility');

  if (visibility !== undefined) setFields.visibility = nextVisibility;
  if (nextVisibility === 'public') setFields.publicId = asset.publicId || newPublicId();
  else unsetFields.push('publicId');

  const updated =
    (await assetRepository.update(userId, id, { set: setFields, unset: unsetFields })) ||
    fail(404, 'File not found');
  return view(updated, true, true, true);
}
