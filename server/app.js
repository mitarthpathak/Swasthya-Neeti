/**
 * The whole API. The local server (server/index.js) and the Vercel function
 * (api/index.js) both run this same app, so they can never drift apart.
 */
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFound } from './lib/http.js';
import { allowedOrigins, rejectForeignWrites } from './lib/origins.js';
import { loadUser } from './lib/sessions.js';
import authRoutes from './routes/auth.js';
import chatRoutes from './routes/chat.js';
import recordRoutes from './routes/records.js';
import serviceRoutes from './routes/services.js';

export function createApp() {
  const app = express();
  // Behind a proxy (Vercel, Render, nginx) the visitor's address is in X-Forwarded-For.
  // Trusting it without a proxy would let anyone dodge the rate limits.
  if (process.env.VERCEL || process.env.TRUST_PROXY) app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors((_req, done) => done(null, { origin: allowedOrigins(), credentials: true })));
  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store'); // Health data must not sit in shared caches.
    next();
  });
  app.use(rejectForeignWrites);
  app.use(express.json({ limit: '200kb' }));
  app.use(loadUser);

  app.use('/api', serviceRoutes, authRoutes, chatRoutes, recordRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
