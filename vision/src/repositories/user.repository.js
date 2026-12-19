import User from '../models/User.js';

export const userRepository = {
  /** Owners who opted into content analysis. Only their assets are ever analysed. */
  findAiEnabledOwners() {
    return User.find({ 'settings.aiContentAccess': true }).select('_id').lean();
  },

  /** Of the given owners, the ones who switched AI access off but still have analysis data to clear. */
  findAiDisabledOwners(ownerIds, limit) {
    if (!ownerIds.length) return Promise.resolve([]);
    return User.find({ _id: { $in: ownerIds }, 'settings.aiContentAccess': { $ne: true } })
      .select('_id')
      .limit(limit)
      .lean();
  },
};
