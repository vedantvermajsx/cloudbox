import { randomBytes } from "node:crypto";
import { model, Schema } from "mongoose";
export const newPublicId = () => randomBytes(16).toString("base64url");

const schema = new Schema(
  {
    ownerId: String,
    originalName: String,
    objectKey: String,
    mimeType: String,
    category: String,
    extension: String,
    size: Number,
    checksum: String,
    // SHA-256 of the stored object, computed on completion. Exact-duplicate detection compares this
    // per owner and needs neither AI nor consent.
    contentHash: String,
    visibility: {
      type: String,
      default: "private",
    },
    publicId: {
      type: String,
      unique: true,
      sparse: true,
    },
    status: {
      type: String,
      default: "ready",
    },
    sourceId: String,
    variant: String,
    variants: {
      micro: String,
      thumb: String,
    },
    // Auto-generated quality variants, e.g. { label: '640px', key: 'users/…/variants/…-640px.jpg', size, mime }.
    qualities: [{ label: String, key: String, size: Number, mime: String }],
    // AI results. The safety fields (nsfwScore/flagged) are written for every image/video regardless of
    // settings; the tags exist only while the owner keeps aiContentAccess on, and are deleted when it is
    // turned off. The embedding and extracted text are never stored on the asset — they live in ai_index.
    ai: {
      nsfwScore: Number,
      flagged: { type: Boolean, default: false },
      flagDismissedAt: Date,
      tags: [String],
      analyzedAt: Date,
    },
  },
  { timestamps: true },
);

schema.index({ ownerId: 1, category: 1, createdAt: -1 });
schema.index({ ownerId: 1, status: 1, createdAt: -1 });
schema.index({ sourceId: 1, status: 1 });
// Exact-duplicate grouping is per owner; hashes are only ever compared within one owner's files.
schema.index({ ownerId: 1, contentHash: 1 });

export default model("Asset", schema);
