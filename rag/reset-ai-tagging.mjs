import mongoose from 'mongoose';

await mongoose.connect(process.env.MONGODB_URI);

const assets = mongoose.connection.db.collection('assets');
const index = mongoose.connection.db.collection('ai_index');

console.log('db name:', mongoose.connection.name);
console.log('total assets:', await assets.countDocuments({}));
console.log('ai.tags:', await assets.countDocuments({ 'ai.tags': { $exists: true } }));
console.log('ai.embedding:', await assets.countDocuments({ 'ai.embedding': { $exists: true } }));
console.log('ai.text:', await assets.countDocuments({ 'ai.text': { $exists: true } }));
console.log('ai.isProcessed:', await assets.countDocuments({ 'ai.isProcessed': { $exists: true } }));
console.log('ai.nsfwScore:', await assets.countDocuments({ 'ai.nsfwScore': { $exists: true } }));
console.log('ai empty {}:', await assets.countDocuments({ ai: {} }));
console.log('ai_index total:', await index.countDocuments({}));
console.log('sample ai docs:', await assets.find({ ai: { $exists: true } }).project({ ai: 1 }).limit(5).toArray());

const wiped = await assets.updateMany(
  {
    $or: [
      { 'ai.tags': { $exists: true } },
      { 'ai.embedding': { $exists: true } },
      { 'ai.text': { $exists: true } },
      { 'ai.isProcessed': { $exists: true } },
    ],
  },
  { $unset: { 'ai.tags': '', 'ai.embedding': '', 'ai.text': '', 'ai.isProcessed': '' } },
);
console.log('assets matched', wiped.matchedCount, 'modified', wiped.modifiedCount);

const emptied = await assets.updateMany({ ai: {} }, { $unset: { ai: '' } });
console.log('empty ai objects removed', emptied.modifiedCount);

const dropped = await index.deleteMany({});
console.log('ai_index rows deleted', dropped.deletedCount);

await mongoose.disconnect();
