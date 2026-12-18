import mongoose from "mongoose";

await mongoose.connect(process.env.MONGODB_URI);

const ids = [
  "6b21670b61607fb1a7e86037",
  "6b21670b61607fb1a7e86031",
  "6b21670d61607fb1a7e8603c",
  "6b21670d61607fb1a7e8603d",
];
const oids = ids.map((i) => new mongoose.Types.ObjectId(i));
const col = mongoose.connection.db.collection("assets");

const r = await col.updateMany(
  { _id: { $in: oids } },
  { $unset: { "ai.isProcessed": "", "ai.tags": "", "ai.embedding": "", "ai.text": "" } },
);
console.log("matched", r.matchedCount, "modified", r.modifiedCount);

const rows = await col
  .find({ _id: { $in: oids } })
  .project({ category: 1, size: 1, extension: 1, "variants.thumb": 1, "ai.isProcessed": 1 })
  .toArray();
for (const x of rows) {
  console.log(String(x._id), x.category, x.size, x.extension, "thumb:" + !!x.variants?.thumb, "isProcessed:" + x.ai?.isProcessed);
}

await mongoose.disconnect();
