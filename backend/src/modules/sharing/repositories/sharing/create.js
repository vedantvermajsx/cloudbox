import { fromDoc } from '../../../../shared/repository/helpers.js';
import ShareLink from '../../models/ShareLink.js';
import { drop } from './drop.js';

export async function create(data) {
    const link = fromDoc(await ShareLink.create(data));
    drop(link.ownerId);
    return link;
  }
