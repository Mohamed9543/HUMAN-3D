import { existsSync, readdirSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFound } from './lib/http.js';
import { createLimits } from './lib/limits.js';
import { createMailer } from './lib/mail.js';
import { readSession, sameSite } from './lib/session.js';
import { administrationRoutes } from './modules/administration.js';
import { analyticsRoutes } from './modules/analytics.js';
import { anatomyRoutes } from './modules/anatomy.js';
import { authRoutes } from './modules/auth.js';
import { learningRoutes } from './modules/learning.js';
import { userRoutes } from './modules/users.js';

const DIST = fileURLToPath(new URL('../../client/dist', import.meta.url));

export function createApp(config, logger, { mailer = createMailer(config, logger), dist = DIST } = {}) {
  const app = express();
  Object.assign(app.locals, { config, mailer, logger });
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.set('query parser', 'simple');

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        // The model decoder is WebAssembly and runs in a worker made from a blob.
        'script-src': ["'self'", "'wasm-unsafe-eval'"],
        'worker-src': ["'self'", 'blob:'],
        'connect-src': ["'self'", 'blob:', 'data:'],
        'img-src': ["'self'", 'blob:', 'data:'],
        'font-src': ["'self'"],
        // The 3D view and the pop-ups set their size and position in style attributes.
        'style-src': ["'self'", "'unsafe-inline'"],
        'frame-ancestors': ["'none'"],
        'upgrade-insecure-requests': config.https ? [] : null,
      },
    },
    strictTransportSecurity: config.https,
  }));
  app.use(compression());

  const api = express.Router();
  api.use(pinoHttp({
    logger,
    // No headers, so cookies never reach the log.
    serializers: { req: ({ id, method, url }) => ({ id, method, url }), res: ({ statusCode }) => ({ statusCode }) },
    customLogLevel: (req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'debug'),
  }));
  const limits = createLimits();
  api.get('/health', (req, res) => {
    const ready = mongoose.connection.readyState === 1;
    res.status(ready ? 200 : 503).json({ ready });
  });
  api.use(limits.api, sameSite, express.json({ limit: '512kb' }));
  // The content is the same for everyone, so it needs no session and can be cached.
  const shared = (req, res, next) => { res.set('Cache-Control', 'public, max-age=300'); next(); };
  api.use('/anatomy', shared, anatomyRoutes());
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, readSession);
  api.use('/auth', authRoutes(limits));
  api.use('/users', userRoutes(limits));
  api.use('/learning', learningRoutes());
  api.use('/analytics', analyticsRoutes());
  api.use('/admin', administrationRoutes());
  api.use(() => { throw notFound('This address'); });
  app.use('/api', api);

  // The built app, when there is one. In development Vite serves it.
  if (existsSync(dist)) {
    // client/compress.mjs leaves a compressed copy next to each large file.
    const packed = new Set(readdirSync(dist, { recursive: true }).filter((f) => f.endsWith('.br')).map((f) => `/${f.slice(0, -3).replaceAll('\\', '/')}`));
    app.use((req, res, next) => {
      if (!packed.has(req.path)) return next();
      res.vary('Accept-Encoding');
      if (req.acceptsEncodings('br')) {
        res.type(extname(req.path)).set('Content-Encoding', 'br');
        req.url = `${req.path}.br`;
      }
      next();
    });
    app.use('/assets', express.static(`${dist}/assets`, { immutable: true, maxAge: '1y', fallthrough: false }));
    app.use(express.static(dist));
    app.get('/{*path}', (req, res, next) => (extname(req.path) ? next() : res.sendFile('index.html', { root: dist })));
  }
  app.use((req, res) => res.status(404).type('text').send('Not found'));
  app.use(errorHandler);
  return app;
}
