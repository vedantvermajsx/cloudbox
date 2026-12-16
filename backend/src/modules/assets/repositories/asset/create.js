import { fromDoc } from '../../../../shared/repository/helpers.js';
import Asset from '../../models/Asset.js';
import { drop } from './drop.js';

export async function create(data) {
    const doc = fromDoc(await Asset.create(data));
    drop(doc.ownerId);
    return doc;
  }
