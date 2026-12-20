import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './errors/errorHandler.js';
import { auth } from './middleware/auth.js';
import { apiLimit } from './middleware/rateLimit.js';
import { requestLogger } from './middleware/requestLogger.js';
import { startWorkers } from './queue/worker.js';
import assetRoutes from './routes/asset.routes.js';
import authRoutes from './routes/auth.routes.js';
import contactRoutes from './routes/contact.routes.js';
import processingRoutes from './routes/processing.routes.js';
import quotaRoutes from './routes/quota.routes.js';
import { links, shared } from './routes/sharing.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import userRoutes from './routes/user.routes.js';

export const app = express();

startWorkers();

if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY);

app.use(helmet(), cors({ origin: env.CLIENT_URL, credentials: true, maxAge: 7200 }), requestLogger);
app.use(
  apiLimit,
  express.json({ limit: '20kb' }),
  cookieParser(),
  (request, response, next) => {
    request.body ??= {};
    next();
  },
);

app.get('/api/health', (request, response) => response.json({ ok: true }));
app.use('/api/contact', contactRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/shared', shared);
app.use('/api/users', auth, userRoutes);
app.use('/api/uploads', auth, uploadRoutes);
app.use('/api/assets', auth, assetRoutes);
app.use('/api/processing', auth, processingRoutes);
app.use('/api/links', auth, links);
app.use('/api/usage', auth, quotaRoutes);
app.use((request, response) => response.status(404).json({ message: 'Not found' }));
app.use(errorHandler);
