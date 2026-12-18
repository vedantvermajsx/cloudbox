import { model, Schema } from 'mongoose';

// Trimmed copy of the API's Asset schema: only the fields this worker reads or writes. It is kept in sync
// by hand, because the two packages never import each other — the database is the whole contract.
const assetSchema = new Schema(
  {
    ownerId: String,
    originalName: String,
    objectKey: String,
    mimeType: String,
    category: String,
    extension: String,
    size: Number,
    status: String,
    sourceId: String,
    variant: String,
    variants: { micro: String, thumb: String },
    contentHash: String,
    // Safety fields (nsfwScore/flagged) are always written; the opt-in analysis tags exist only while
    // the owner keeps aiContentAccess on. The embedding and extracted text live in `ai_index`, not here.
    ai: {
      nsfwScore: Number,
      flagged: Boolean,
      flagDismissedAt: Date,
      tags: [String],
      analyzedAt: Date,
      // Set once the opt-in content analysis (tags) has run, so the sweep does not repeat it.
      isProcessed: Boolean,
    },
  },
  { timestamps: true },
);

export default model('Asset', assetSchema);
