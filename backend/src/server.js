import mongoose from "mongoose";
import { env } from "./config/env.js";
import { emailReady } from "./services/email.service.js";
import { drainWorkers, stopWorkers } from "./queue/worker.js";
import { flushLogs } from "./middleware/requestLogger.js";
import { assetRepository } from "./repositories/asset.repository.js";
import { app } from "./app.js";
import {
  reconcileProcessing,
  reconcileVariants,
} from "./services/reconciliation.service.js";
import { sweep } from "./services/upload.service.js";
await mongoose.connect(env.MONGODB_URI);
await Promise.all(Object.values(mongoose.models).map((m) => m.init())); // unique indexes before traffic
console.log(
  emailReady
    ? "Email: using EmailJS"
    : "Email: EmailJS keys missing, codes print here",
);
await assetRepository.assignMissingPublicIds();
await reconcileProcessing();
await reconcileVariants();
const run = () =>
  sweep().catch((e) => console.error("Sweep failed:", e.message));
run();
const timer = setInterval(run, 60_000);
const server = app.listen(env.PORT, () =>
  console.log(`CloudBox API on port ${env.PORT}`),
);
const timeout = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    clearInterval(timer);
    server.close(async () => {
      await Promise.race([drainWorkers(), timeout(10_000)]);
      stopWorkers();
      await flushLogs();
      await mongoose.disconnect();
    });
  });
