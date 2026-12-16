import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { auth } from './modules/gateway/middleware/auth.js';
import { requestLogger } from './modules/gateway/middleware/requestLogger.js';
import { apiLimit } from './modules/gateway/middleware/rateLimit.js';
import authRoutes from './modules/auth/routes/auth.routes.js';
import users from './modules/users/routes/user.routes.js';
import uploads from './modules/uploads/routes/upload.routes.js';
import assets from './modules/assets/routes/asset.routes.js';
import processing from './modules/processing/routes/processing.routes.js';
import usage from './modules/quotas/routes/quota.routes.js';
import contact from './modules/gateway/routes/contact.js';
import media from './modules/media/routes/media.routes.js';
import { links, shared } from './modules/sharing/routes/sharing.routes.js';
import { errorHandler } from './shared/errors/errorHandler.js';
import { startWorkers } from './modules/queue/workers/worker.js';
export const app = express();
startWorkers(); // consumers; imported by tests too so mail behaves like production
if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);
app.use(helmet(), cors({ origin: env.CLIENT_URL, credentials: true }), requestLogger);
app.use('/api/media', media); // before apiLimit: it has its own limit, so image grids do not use up the API quota
app.use(apiLimit, express.json({ limit: '20kb' }), cookieParser(),
  (req, res, next) => { req.body ??= {}; next(); });
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/contact', contact);
app.use('/api/auth', authRoutes);
app.use('/api/shared', shared);
app.use('/api/users', auth, users);
app.use('/api/uploads', auth, uploads);
app.use('/api/assets', auth, assets);
app.use('/api/processing', auth, processing);
app.use('/api/links', auth, links);
app.use('/api/usage', auth, usage);
app.use((req, res) => res.status(404).json({ message: 'Not found' }));
app.use(errorHandler);
