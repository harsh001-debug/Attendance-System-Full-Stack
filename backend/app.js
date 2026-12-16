import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import apiRoutes from './routes/api.js';
import { verifyOrigin } from './middleware/auth.js';
import { errorHandler } from './utils/errors.js';
import { createSignupMailer } from './services/email.js';

const dist = fileURLToPath(new URL('../frontend/dist/', import.meta.url));

export function createApp(config, {
  clock = () => new Date(), serveClient = config.production, sendCode = createSignupMailer(config.smtp),
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (config.onRender) app.set('trust proxy', 1);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        'upgrade-insecure-requests': config.production ? [] : null,
        'style-src-attr': ["'unsafe-inline'"],
      },
    },
    strictTransportSecurity: config.production,
  }));
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', verifyOrigin(config.origin), express.json({ limit: '16kb' }), cookieParser());
  app.use('/api', apiRoutes(config, clock, sendCode));
  app.use('/api', (_req, res) => res.status(404).json({ message: 'API endpoint not found.' }));

  if (serveClient) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res, next) => {
      if (!req.accepts('html') || req.path.split('/').at(-1).includes('.')) return next();
      res.sendFile('index.html', { root: dist });
    });
  }

  app.use((_req, res) => res.status(404).json({ message: 'Page not found.' }));
  app.use(errorHandler);
  return app;
}
