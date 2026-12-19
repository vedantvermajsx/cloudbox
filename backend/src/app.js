import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { auth } from "./middleware/auth.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { apiLimit } from "./middleware/rateLimit.js";
import authRoutes from "./routes/auth.routes.js";
import users from "./routes/user.routes.js";
import uploads from "./routes/upload.routes.js";
import assets from "./routes/asset.routes.js";
import processing from "./routes/processing.routes.js";
import usage from "./routes/quota.routes.js";
import contact from "./routes/contact.routes.js";
import { links, shared } from "./routes/sharing.routes.js";
import { errorHandler } from "./errors/errorHandler.js";
import { startWorkers } from "./queue/worker.js";
export const app = express();
startWorkers(); // consumers; imported by tests too so mail behaves like production
if (env.TRUST_PROXY) app.set("trust proxy", env.TRUST_PROXY);
app.use(
  helmet(),
  cors({ origin: env.CLIENT_URL, credentials: true }),
  requestLogger,
);
app.use(
  apiLimit,
  express.json({ limit: "20kb" }),
  cookieParser(),
  (req, res, next) => {
    req.body ??= {};
    next();
  },
);
app.get("/api/health", (req, res) => res.json({ ok: true }));
app.use("/api/contact", contact);
app.use("/api/auth", authRoutes);
app.use("/api/shared", shared);
app.use("/api/users", auth, users);
app.use("/api/uploads", auth, uploads);
app.use("/api/assets", auth, assets);
app.use("/api/processing", auth, processing);
app.use("/api/links", auth, links);
app.use("/api/usage", auth, usage);
app.use((req, res) => res.status(404).json({ message: "Not found" }));
app.use(errorHandler);
