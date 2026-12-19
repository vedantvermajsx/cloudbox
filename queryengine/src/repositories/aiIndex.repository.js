import AiIndex from '../models/AiIndex.js';

export const aiIndexRepository = {
  /** The rows this owner's queries are ranked against. Embeddings ride along, so the page stays one read. */
  async findByOwner(ownerId) {
    const t = Date.now();
    const rows = await AiIndex.find({ ownerId }).select('objectId tags text embedding').lean();
    console.log(`[search] db find ai_index owner=${ownerId} rows=${rows.length} elapsed=${Date.now() - t}ms`);
    return rows;
  },
};
