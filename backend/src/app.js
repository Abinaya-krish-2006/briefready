import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { AppError, securityHeaders } from './middleware/security.js';
import { createAnalyzeRouter } from './routes/analyzeRoutes.js';

export function createApp({ claudeClientOverride, geminiFetchOverride } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(securityHeaders);

  app.use(
    cors({
      origin(origin, callback) {
        // Allow requests with no Origin header (e.g. curl, same-origin server probes)
        if (!origin) return callback(null, true);
        if (config.allowedOrigin.includes('*') || config.allowedOrigin.includes(origin)) {
          return callback(null, true);
        }
        return callback(
          new AppError('Origin is not allowed by CORS configuration.', {
            status: 403,
            code: 'CORS_FORBIDDEN',
            retryable: false,
          })
        );
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type'],
    })
  );

  // Strict JSON body size limit
  app.use(express.json({ limit: '100kb' }));

  app.use('/api', createAnalyzeRouter({ claudeClientOverride, geminiFetchOverride }));

  app.use((_req, _res, next) => {
    next(
      new AppError('API endpoint not found.', {
        status: 404,
        code: 'NOT_FOUND',
        retryable: false,
      })
    );
  });

  app.use(errorHandler);

  return app;
}
