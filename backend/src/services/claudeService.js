import Anthropic from '@anthropic-ai/sdk';
import {
  config,
  getActiveModel,
  getActiveProvider,
  isClaudeConfigured,
  isGeminiConfigured,
} from '../config/env.js';
import { AppError } from '../middleware/security.js';
import {
  ANALYSIS_SYSTEM_PROMPT,
  REPLY_SYSTEM_PROMPT,
  SCOPE_CREEP_SYSTEM_PROMPT,
  buildAnalysisUserPrompt,
  buildReplyUserPrompt,
  buildScopeCreepUserPrompt,
} from './promptBuilder.js';
import {
  parseStrictJson,
  validateAndNormalizeAnalysis,
  validateAndNormalizeReplyAnalysis,
  validateAndNormalizeScopeAnalysis,
} from './validator.js';
import {
  verifyProposedChangesQuotes,
  verifyRequirementsQuotes,
  verifyScopeItemsQuotes,
} from './quoteVerifier.js';

function mapAnthropicError(error) {
  if (error instanceof AppError) {
    return error;
  }

  const name = error?.name || '';
  const status = error?.status;
  const message = String(error?.message || '');

  if (
    name === 'AbortError' ||
    name === 'APIConnectionTimeoutError' ||
    message.toLowerCase().includes('timeout') ||
    message.toLowerCase().includes('aborted')
  ) {
    return new AppError(
      'The AI analysis took too long and timed out. Your message is preserved—please retry.',
      { status: 504, code: 'AI_TIMEOUT', retryable: true }
    );
  }

  if (status === 400 && message.toLowerCase().includes('credit balance')) {
    return new AppError(
      'Your Anthropic API credit balance is too low. Add credits in the Anthropic Console or switch to a free Gemini API key in backend/.env.',
      { status: 402, code: 'AI_BILLING_ERROR', retryable: false }
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'The server could not authenticate with the Claude API. Please verify ANTHROPIC_API_KEY in backend/.env.',
      { status: 502, code: 'AI_AUTH_ERROR', retryable: false }
    );
  }

  if (status === 404) {
    return new AppError(
      `The configured Claude model ("${config.claudeModel}") was not found or is unavailable. Check CLAUDE_MODEL in backend/.env.`,
      { status: 502, code: 'AI_MODEL_ERROR', retryable: false }
    );
  }

  if (status === 429) {
    return new AppError(
      'The Claude API rate limit was reached. Please wait a moment and try again.',
      { status: 429, code: 'AI_RATE_LIMIT', retryable: true }
    );
  }

  if (status === 529 || (status && status >= 500)) {
    return new AppError(
      'The Claude API is temporarily unavailable. Your message is preserved—please retry shortly.',
      { status: 503, code: 'AI_UNAVAILABLE', retryable: true }
    );
  }

  if (name === 'APIConnectionError' || message.toLowerCase().includes('network')) {
    return new AppError(
      'Could not connect to the Claude API. Please check your internet connection and retry.',
      { status: 503, code: 'AI_NETWORK_ERROR', retryable: true }
    );
  }

  return new AppError(
    'Unable to complete AI analysis right now. Your message is preserved—please try again.',
    { status: 502, code: 'AI_PROVIDER_ERROR', retryable: true }
  );
}

function mapGeminiError(error, status, detailMessage = '') {
  if (error instanceof AppError) {
    return error;
  }

  const name = error?.name || '';
  const msg = String(detailMessage || error?.message || '').toLowerCase();

  if (name === 'AbortError' || msg.includes('timeout') || msg.includes('aborted')) {
    return new AppError(
      'The Gemini AI analysis took too long and timed out. Your message is preserved—please retry.',
      { status: 504, code: 'AI_TIMEOUT', retryable: true }
    );
  }

  if (status === 400 && (msg.includes('api key') || msg.includes('api_key_invalid'))) {
    return new AppError(
      'Your GEMINI_API_KEY is invalid. Copy a valid free key from Google AI Studio into backend/.env and restart.',
      { status: 502, code: 'AI_AUTH_ERROR', retryable: false }
    );
  }

  if (status === 401 || status === 403) {
    return new AppError(
      'The server could not authenticate with the Gemini API. Please verify GEMINI_API_KEY in backend/.env.',
      { status: 502, code: 'AI_AUTH_ERROR', retryable: false }
    );
  }

  if (status === 404) {
    return new AppError(
      `The configured Gemini model ("${config.geminiModel}") was not found. Check GEMINI_MODEL in backend/.env.`,
      { status: 502, code: 'AI_MODEL_ERROR', retryable: false }
    );
  }

  if (status === 429) {
    return new AppError(
      'The Gemini free-tier rate limit was reached. Please wait a few seconds and try again.',
      { status: 429, code: 'AI_RATE_LIMIT', retryable: true }
    );
  }

  if (status && status >= 500) {
    return new AppError(
      'The Gemini API is temporarily unavailable. Your message is preserved—please retry shortly.',
      { status: 503, code: 'AI_UNAVAILABLE', retryable: true }
    );
  }

  if (error instanceof TypeError || msg.includes('fetch failed') || msg.includes('network')) {
    return new AppError(
      'Could not connect to the Gemini API. Please check your internet connection and retry.',
      { status: 503, code: 'AI_NETWORK_ERROR', retryable: true }
    );
  }

  return new AppError(
    'Unable to complete Gemini AI analysis right now. Your message is preserved—please try again.',
    { status: 502, code: 'AI_PROVIDER_ERROR', retryable: true }
  );
}

function createDefaultAnthropicClient() {
  if (!isClaudeConfigured()) {
    throw new AppError(
      'No AI API key is configured. Add a free GEMINI_API_KEY (or ANTHROPIC_API_KEY) to backend/.env and restart the backend server.',
      { status: 503, code: 'AI_NOT_CONFIGURED', retryable: false }
    );
  }

  return new Anthropic({
    apiKey: config.anthropicApiKey,
    timeout: config.requestTimeoutMs,
    maxRetries: 1,
  });
}

function extractTextFromAnthropicResponse(response) {
  if (!response || !Array.isArray(response.content)) {
    throw new AppError('The AI returned an unexpected response structure. Please retry.', {
      status: 502,
      code: 'INVALID_AI_RESPONSE',
      retryable: true,
    });
  }

  const textParts = response.content
    .filter((block) => block && block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text);

  if (textParts.length === 0) {
    throw new AppError('The AI response did not contain any text content. Please retry.', {
      status: 502,
      code: 'EMPTY_AI_RESPONSE',
      retryable: true,
    });
  }

  return textParts.join('\n');
}

function extractTextFromGeminiResponse(payload) {
  const candidates = payload?.candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) {
    throw new AppError(
      'Gemini did not return any analysis output. Please retry with a slightly clearer message.',
      { status: 502, code: 'EMPTY_AI_RESPONSE', retryable: true }
    );
  }

  const parts = candidates[0]?.content?.parts;
  if (!Array.isArray(parts) || parts.length === 0) {
    throw new AppError('The Gemini response did not contain any text content. Please retry.', {
      status: 502,
      code: 'EMPTY_AI_RESPONSE',
      retryable: true,
    });
  }

  const text = parts
    .filter((p) => p && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n');

  if (!text.trim()) {
    throw new AppError('The Gemini response was empty. Please retry.', {
      status: 502,
      code: 'EMPTY_AI_RESPONSE',
      retryable: true,
    });
  }

  return text;
}

async function callClaudeJson({ systemPrompt, userPrompt, clientOverride, maxTokens = 4096 }) {
  const client = clientOverride || createDefaultAnthropicClient();
  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  try {
    const response = await client.messages.create(
      {
        model: config.claudeModel,
        max_tokens: maxTokens,
        temperature: 0,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      },
      { signal: controller.signal }
    );

    const rawText = extractTextFromAnthropicResponse(response);
    return {
      parsedJson: parseStrictJson(rawText),
      provider: 'claude',
      model: config.claudeModel,
    };
  } catch (error) {
    throw mapAnthropicError(error);
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function callGeminiJson({
  systemPrompt,
  userPrompt,
  fetchOverride,
  maxTokens = 4096,
}) {
  if (!fetchOverride && !isGeminiConfigured()) {
    throw new AppError(
      'GEMINI_API_KEY is not configured. Add your free key from Google AI Studio to backend/.env and restart the backend server.',
      { status: 503, code: 'AI_NOT_CONFIGURED', retryable: false }
    );
  }

  const fetchFn = fetchOverride || fetch;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.geminiModel
  )}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: userPrompt }],
          },
        ],
        generationConfig: {
          temperature: 0,
          maxOutputTokens: maxTokens,
          responseMimeType: 'application/json',
        },
      }),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const apiMsg = payload?.error?.message || '';
      throw mapGeminiError(null, response.status, apiMsg);
    }

    const rawText = extractTextFromGeminiResponse(payload);
    return {
      parsedJson: parseStrictJson(rawText),
      provider: 'gemini',
      model: config.geminiModel,
    };
  } catch (error) {
    throw mapGeminiError(error);
  } finally {
    clearTimeout(timeoutHandle);
  }
}

async function callActiveAiJson({
  systemPrompt,
  userPrompt,
  clientOverride,
  geminiFetchOverride,
  maxTokens = 4096,
}) {
  if (clientOverride) {
    return callClaudeJson({ systemPrompt, userPrompt, clientOverride, maxTokens });
  }

  if (geminiFetchOverride) {
    return callGeminiJson({
      systemPrompt,
      userPrompt,
      fetchOverride: geminiFetchOverride,
      maxTokens,
    });
  }

  const provider = getActiveProvider();
  if (provider === 'gemini') {
    return callGeminiJson({ systemPrompt, userPrompt, maxTokens });
  }
  if (provider === 'claude') {
    return callClaudeJson({ systemPrompt, userPrompt, maxTokens });
  }

  throw new AppError(
    'No AI API key is configured yet. Add a free GEMINI_API_KEY (recommended) or ANTHROPIC_API_KEY to backend/.env and restart the backend server.',
    { status: 503, code: 'AI_NOT_CONFIGURED', retryable: false }
  );
}

export async function analyzeClientRequest(
  clientMessage,
  { clientOverride, geminiFetchOverride, outputLanguage = 'English' } = {}
) {
  const { parsedJson, provider, model } = await callActiveAiJson({
    systemPrompt: ANALYSIS_SYSTEM_PROMPT,
    userPrompt: buildAnalysisUserPrompt(clientMessage, outputLanguage),
    clientOverride,
    geminiFetchOverride,
    maxTokens: 8192,
  });

  const normalized = validateAndNormalizeAnalysis(parsedJson);
  const verifiedRequirements = verifyRequirementsQuotes(
    normalized.requirements,
    clientMessage
  );

  const counts = {
    total: verifiedRequirements.length,
    confirmed: verifiedRequirements.filter((r) => r.status === 'CONFIRMED').length,
    unclear: verifiedRequirements.filter((r) => r.status === 'UNCLEAR').length,
    missing: verifiedRequirements.filter((r) => r.status === 'MISSING').length,
    unverifiedQuotesRemoved: verifiedRequirements.filter(
      (r) => r.status !== 'MISSING' && !r.quoteVerified
    ).length,
    contradictions: verifiedRequirements.filter((r) => r.contradiction).length,
  };

  return {
    originalRequest: clientMessage,
    analysedAt: new Date().toISOString(),
    provider,
    model,
    outputLanguage,
    summary: normalized.summary,
    detectedLanguage: normalized.detectedLanguage,
    counts,
    requirements: verifiedRequirements,
    clarificationQuestions: normalized.clarificationQuestions,
    projectBrief: normalized.projectBrief,
  };
}

export async function analyzeClientReply(
  { originalRequest, currentBrief, currentRequirements, clientReply },
  { clientOverride, geminiFetchOverride } = {}
) {
  const { parsedJson, provider, model } = await callActiveAiJson({
    systemPrompt: REPLY_SYSTEM_PROMPT,
    userPrompt: buildReplyUserPrompt({
      originalRequest,
      currentBrief,
      currentRequirements,
      clientReply,
    }),
    clientOverride,
    geminiFetchOverride,
    maxTokens: 3072,
  });

  const normalized = validateAndNormalizeReplyAnalysis(parsedJson);
  const verifiedChanges = verifyProposedChangesQuotes(
    normalized.proposedChanges,
    clientReply,
    originalRequest
  );

  return {
    analysedAt: new Date().toISOString(),
    provider,
    model,
    clientReply,
    replySummary: normalized.replySummary,
    proposedChanges: verifiedChanges,
    remainingOpenQuestions: normalized.remainingOpenQuestions,
    counts: {
      total: verifiedChanges.length,
      newConfirmations: verifiedChanges.filter((c) => c.changeType === 'new_confirmation').length,
      changes: verifiedChanges.filter((c) => c.changeType === 'change').length,
      contradictions: verifiedChanges.filter((c) => c.changeType === 'contradiction').length,
      stillUnclear: verifiedChanges.filter((c) => c.changeType === 'still_unclear').length,
    },
  };
}

export async function analyzeScopeCreep(
  { baselineBrief, baselineRequirements, newRequest },
  { clientOverride, geminiFetchOverride } = {}
) {
  const { parsedJson, provider, model } = await callActiveAiJson({
    systemPrompt: SCOPE_CREEP_SYSTEM_PROMPT,
    userPrompt: buildScopeCreepUserPrompt({
      baselineBrief,
      baselineRequirements,
      newRequest,
    }),
    clientOverride,
    geminiFetchOverride,
    maxTokens: 3072,
  });

  const normalized = validateAndNormalizeScopeAnalysis(parsedJson);
  const verified = verifyScopeItemsQuotes(
    normalized.items,
    normalized.removedFromScope,
    newRequest
  );

  const counts = {
    total: verified.items.length,
    withinScope: verified.items.filter((i) => i.classification === 'WITHIN_SCOPE').length,
    newScope: verified.items.filter((i) => i.classification === 'NEW_SCOPE').length,
    modifiedScope: verified.items.filter((i) => i.classification === 'MODIFIED_SCOPE').length,
    needsClarification: verified.items.filter(
      (i) => i.classification === 'NEEDS_CLARIFICATION'
    ).length,
    removed: verified.removedFromScope.length,
  };

  return {
    analysedAt: new Date().toISOString(),
    provider,
    model,
    newRequest,
    summary: normalized.summary,
    hasScopeCreep: normalized.hasScopeCreep,
    scopeWarning: normalized.scopeWarning,
    items: verified.items,
    removedFromScope: verified.removedFromScope,
    counts,
  };
}

export { getActiveModel, getActiveProvider };
