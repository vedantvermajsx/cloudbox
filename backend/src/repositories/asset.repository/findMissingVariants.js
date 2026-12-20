import Asset from '../../models/Asset.js';

export function findMissingVariants() {
  return Asset.find({
    status: 'ready',
    category: { $in: ['image', 'video'] },
    'variants.micro': { $exists: false },
  })
    .select('_id ownerId category extension')
    .lean();
}
