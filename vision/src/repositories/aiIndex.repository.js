import AiIndex from '../models/AiIndex.js';

export const aiIndexRepository = {
  /** The rows this owner's queries are ranked against. Embeddings ride along, so the page stays one read. */
  findByOwner(ownerId) {
    return AiIndex.find({ ownerId }).select('objectId tags text embedding').lean();
  },

  /** Writes (or replaces) one asset's index row. Idempotent: re-running overwrites the same values. */
  upsert(objectId, fields) {
    return AiIndex.updateOne({ objectId }, { $set: fields }, { upsert: true });
  },

  /** Drops every index row an owner has, so their files stop matching a meaning search. */
  deleteByOwner(ownerId) {
    return AiIndex.deleteMany({ ownerId });
  },

  /** Every owner that still has index rows — the candidates for cleanup after they switch AI access off. */
  listOwners() {
    return AiIndex.distinct('ownerId');
  },
};
