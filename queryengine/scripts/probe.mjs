// Temporary read-only probe: details of the three assets stuck without an index row. Delete after use.
import mongoose from 'mongoose';

const ids = ['6b22395644e4ffc4af00835a', '6b24cc7d96013359d51c5308', '6b262108be2ddb6c83ed4f38'];
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error('MONGODB_URI is not set');
await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
const db = mongoose.connection.db;

for (const a of await db
  .collection('assets')
  .find({ _id: { $in: ids.map((i) => new mongoose.Types.ObjectId(i)) } })
  .toArray()) {
  console.log(
    JSON.stringify({
      _id: String(a._id),
      category: a.category,
      extension: a.extension,
      mimeType: a.mimeType,
      size: a.size,
      status: a.status,
      objectKey: a.objectKey,
      ownerId: a.ownerId,
      ai: a.ai,
      updatedAt: a.updatedAt,
    }),
  );
}

await mongoose.disconnect();
