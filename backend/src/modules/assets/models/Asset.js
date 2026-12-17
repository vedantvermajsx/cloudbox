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
  },
  { timestamps: true },
);

schema.index({ ownerId: 1, category: 1, createdAt: -1 });
schema.index({ ownerId: 1, status: 1, createdAt: -1 });
schema.index({ sourceId: 1, status: 1 });

export default model("Asset", schema);
