import Asset from '../../models/Asset.js';

/** Ready image/video files that never got a micro variant (a restart lost their job). Runs at startup. */
export const findMissingVariants = () =>
  Asset.find({ status: 'ready', category: { $in: ['image', 'video'] }, 'variants.micro': { $exists: false } })
    .select('_id ownerId category extension')
    .lean();
