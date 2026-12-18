import { model, Schema } from 'mongoose';

// Flat search index the RAG query reads: one row per analysed asset, so answering a search never has to
// touch the full Asset documents. Written by the analysis jobs and removed for an owner when AI access
// is turned off. `objectId` is the Asset's _id; `type` is its category; `tags` is everything produced.
const aiIndexSchema = new Schema(
  {
    objectId: { type: Schema.Types.ObjectId, ref: 'Asset', required: true, unique: true },
    ownerId: String, // scopes a query to one owner's files
    type: String, // image | video | audio | application | archive | document
    tags: { type: [String], default: [] },
    embedding: [Number], // CLIP vector, used to rank results by meaning
    text: String, // searchable/extracted text
  },
  { timestamps: true },
);
aiIndexSchema.index({ ownerId: 1, type: 1 });
aiIndexSchema.index({ ownerId: 1, tags: 1 });

export default model('AiIndex', aiIndexSchema, 'ai_index');
