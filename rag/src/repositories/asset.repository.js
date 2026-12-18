import Asset from '../models/Asset.js';

export const assetRepository = {
  /** The asset as this worker sees it, or null when it is not a finished original file. */
  findReadyById(assetId) {
    return Asset.findOne({ _id: assetId, status: 'ready', sourceId: { $exists: false } }).lean();
  },

  /**
   * Assets still missing the always-on safety scan. `ai.analyzedAt` marks the scan as done. Images are
   * ready immediately; videos only once their extracted frame (the thumb) exists. Only used while
   * AI_NSFW_ENABLED=true.
   */
  findNeedingSafetyScan(limit) {
    return Asset.find({
      status: 'ready',
      sourceId: { $exists: false },
      category: { $in: ['image', 'video'] },
      'ai.analyzedAt': { $exists: false },
      $or: [{ category: 'image' }, { 'variants.thumb': { $type: 'string' } }],
    })
      .sort({ createdAt: 1 })
      .limit(limit)
      .select('_id')
      .lean();
  },

  /**
   * Assets still missing the opt-in content analysis, restricted to the given owners (the sweep passes
   * only owners who have it switched on). `ai.isProcessed` marks it as done. Videos wait for their frame;
   * documents and images are ready at once.
   */
  findNeedingAnalysis(ownerIds, limit) {
    if (!ownerIds.length) return Promise.resolve([]);
    return Asset.find({
      ownerId: { $in: ownerIds },
      status: 'ready',
      sourceId: { $exists: false },
      category: { $in: ['image', 'video', 'document'] },
      'ai.isProcessed': { $ne: true },
      $or: [{ category: 'image' }, { category: 'document' }, { 'variants.thumb': { $type: 'string' } }],
    })
      .sort({ createdAt: 1 })
      .limit(limit)
      .select('_id')
      .lean();
  },

  /**
   * Records the human-facing result on the asset: the tags shown to the owner, and the processed flag
   * that stops the sweep re-processing it. The embedding and extracted text are NOT stored here — they
   * live only in `ai_index`, which is the store queries actually rank against.
   */
  setAnalysis(assetId, tags) {
    return Asset.updateOne({ _id: assetId }, { $set: { 'ai.tags': tags, 'ai.isProcessed': true } });
  },

  /**
   * Marks an asset as processed with nothing to index, so the sweep stops picking it up instead of
   * downloading the same unreadable file every 30 seconds. The asset itself is untouched.
   */
  markProcessed(assetId) {
    return Asset.updateOne({ _id: assetId }, { $set: { 'ai.isProcessed': true } });
  },

  /** Writes ONLY the safety fields — never tags, embeddings or text. */
  setSafetyScan(assetId, { nsfwScore, flagged }) {
    return Asset.updateOne(
      { _id: assetId },
      { $set: { 'ai.nsfwScore': nsfwScore, 'ai.flagged': flagged, 'ai.analyzedAt': new Date() } },
    );
  },

  /** Removes everything the opt-in analysis produced for an owner. Safety fields and the files stay. */
  unsetAnalysis(ownerId) {
    return Asset.updateMany(
      { ownerId },
      { $unset: { 'ai.tags': '', 'ai.isProcessed': '', 'ai.embedding': '', 'ai.text': '' } },
    );
  },
};
