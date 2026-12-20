import mongoose from 'mongoose';
import { app } from './app.js';
import { env } from './config/env.js';
import { flushLogs } from './middleware/requestLogger.js';
import { drainWorkers, stopWorkers } from './queue/worker.js';
import { assetRepository } from './repositories/asset.repository.js';
import { emailReady } from './services/email.service.js';
import { reconcileProcessing, reconcileVariants } from './services/reconciliation.service.js';
import { sweep } from './services/upload.service.js';

await mongoose.connect(env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map((model) => model.init()));

console.log(emailReady ? 'Email: using EmailJS' : 'Email: EmailJS keys missing, codes print here');

await assetRepository.assignMissingPublicIds();
await reconcileProcessing();
await reconcileVariants();

const runSweep = () => sweep().catch((error) => console.error('Sweep failed:', error.message));
runSweep();
const sweepTimer = setInterval(runSweep, 60_000);

const server = app.listen(env.PORT, () => {
  console.log(`CloudBox API on port ${env.PORT}`);
});

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    clearInterval(sweepTimer);
    server.close(async () => {
      await Promise.race([drainWorkers(), delay(10_000)]);
      stopWorkers();
      await flushLogs();
      await mongoose.disconnect();
    });
  });
}
