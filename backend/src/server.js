import mongoose from 'mongoose';
import { env } from './config/env.js';
import { emailReady } from './modules/notifications/services/email.service.js';
import { drainWorkers, stopWorkers } from './modules/queue/workers/worker.js';
import { flushLogs } from './modules/gateway/middleware/requestLogger.js';
import Asset, { newPublicId } from './modules/assets/models/Asset.js';
import { app } from './app.js';
import { reconcileProcessing } from './modules/processing/services/reconciliation.service.js';
import { sweep } from './modules/uploads/services/upload.service.js';
await mongoose.connect(env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map(m => m.init())); // unique indexes before traffic
console.log(emailReady ? 'Email: using EmailJS' : 'Email: EmailJS keys missing, codes print here');
// public files from before random public IDs get one now
for (const a of await Asset.find({ visibility: 'public', publicId: null })) await a.set({ publicId: newPublicId() }).save();
await reconcileProcessing(); // clear temp files, re-queue conversions a restart interrupted
const run = () => sweep().catch(e => console.error('Sweep failed:', e.message));
run();
const timer = setInterval(run, 60_000);
const server = app.listen(env.PORT, () => console.log(`CloudBox API on port ${env.PORT}`));
const timeout = ms => new Promise(resolve => setTimeout(resolve, ms));
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
  clearInterval(timer);
  server.close(async () => {
    await Promise.race([drainWorkers(), timeout(10_000)]); // give queued mail a chance; unfinished conversions are re-queued on next start
    stopWorkers();
    await flushLogs();
    await mongoose.disconnect();
  });
});
