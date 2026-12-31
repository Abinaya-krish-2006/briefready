import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { AppError, securityHeaders } from './middleware/security.js';
import { createAnalyzeRouter } from './routes/analyzeRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FRONTEND_DIST_DIR = path.resolve(__dirname, '../../frontend/dist');

export function createApp({ claudeClientOverride, geminiFetchOverride } = {}) {
  const app = express();

  app.disable('x-powered-by');
  // Apply strict API security headers only on /api routes so served frontend HTML works normally
  app.use('/api', securityHeaders);

  app.use(
    '/api',
    cors((req, callback) => {
      const origin = req.get('Origin');
      const proto = (req.get('x-forwarded-proto') || req.protocol || 'http')
        .split(',')[0]
        .trim();
      const host = req.get('host');
      const sameOrigin = Boolean(host && origin === `${proto}://${host}`);

      // Allow requests with no Origin header, same-origin requests, or explicitly allowed origins
      if (
        !origin ||
        sameOrigin ||
        config.allowedOrigin.includes('*') ||
        config.allowedOrigin.includes(origin)
      ) {
        return callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'OPTIONS'],
          allowedHeaders: ['Content-Type'],
        });
      }

      return callback(
        new AppError('Origin is not allowed by CORS configuration.', {
          status: 403,
          code: 'CORS_FORBIDDEN',
          retryable: false,
        })
      );
    })
  );

  // Strict JSON body size limit
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createAnalyzeRouter({ claudeClientOverride, geminiFetchOverride }));

  app.use('/api', (_req, _res, next) => {
    next(
      new AppError('API endpoint not found.', {
        status: 404,
        code: 'NOT_FOUND',
        retryable: false,
      })
    );
  });

  // In single-service production deployments (e.g. Render only), serve built Vite frontend
  if (fs.existsSync(path.join(FRONTEND_DIST_DIR, 'index.html'))) {
    app.use(express.static(FRONTEND_DIST_DIR));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(FRONTEND_DIST_DIR, 'index.html'));
    });
  } else {
    app.use((_req, _res, next) => {
      next(
        new AppError('API endpoint not found.', {
          status: 404,
          code: 'NOT_FOUND',
          retryable: false,
        })
      );
    });
  }

  app.use(errorHandler);

  return app;
}
