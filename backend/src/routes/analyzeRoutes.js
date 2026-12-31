import { Router } from 'express';
import {
  config,
  getActiveModel,
  getActiveProvider,
  isAiConfigured,
} from '../config/env.js';
import { createRateLimiter } from '../middleware/security.js';
import {
  validateAnalyzeRequest,
  validateReplyRequest,
  validateScopeRequest,
} from '../middleware/validateRequest.js';
import {
  analyzeClientReply,
  analyzeClientRequest,
  analyzeScopeCreep,
} from '../services/claudeService.js';

export function createAnalyzeRouter({ claudeClientOverride, geminiFetchOverride } = {}) {
  const router = Router();
  const aiRateLimit = createRateLimiter({ windowMs: 60_000, maxRequests: 25 });

  router.get('/health', (_req, res) => {
    const provider = claudeClientOverride
      ? 'claude'
      : geminiFetchOverride
        ? 'gemini'
        : getActiveProvider();
    res.json({
      status: 'ok',
      service: 'BRIEFREADY API',
      aiConfigured:
        isAiConfigured() || Boolean(claudeClientOverride) || Boolean(geminiFetchOverride),
      provider,
      model: getActiveModel(),
      maxInputLength: config.maxInputLength,
      privacy: 'No client requests are stored in a database.',
    });
  });

  router.post('/analyze', aiRateLimit, validateAnalyzeRequest, async (req, res, next) => {
    try {
      const result = await analyzeClientRequest(req.validatedBody.clientMessage, {
        clientOverride: claudeClientOverride,
        geminiFetchOverride,
        outputLanguage: req.validatedBody.outputLanguage,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/analyze-reply', aiRateLimit, validateReplyRequest, async (req, res, next) => {
    try {
      const result = await analyzeClientReply(req.validatedBody, {
        clientOverride: claudeClientOverride,
        geminiFetchOverride,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.post('/analyze-scope', aiRateLimit, validateScopeRequest, async (req, res, next) => {
    try {
      const result = await analyzeScopeCreep(req.validatedBody, {
        clientOverride: claudeClientOverride,
        geminiFetchOverride,
      });
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
