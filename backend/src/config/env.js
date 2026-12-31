import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load backend/.env first, then allow root .env as fallback without overriding
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

function parsePositiveInt(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const config = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parsePositiveInt(process.env.PORT, 5000),
  aiProvider: (process.env.AI_PROVIDER || 'auto').trim().toLowerCase(),
  geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
  geminiModel: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  anthropicApiKey: (process.env.ANTHROPIC_API_KEY || '').trim(),
  claudeModel: (process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514').trim(),
  allowedOrigin: (process.env.ALLOWED_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  maxInputLength: parsePositiveInt(process.env.MAX_INPUT_LENGTH, 15000),
  requestTimeoutMs: parsePositiveInt(process.env.REQUEST_TIMEOUT_MS, 45000),
};

export function isGeminiConfigured() {
  return Boolean(
    config.geminiApiKey &&
      config.geminiApiKey !== 'your_gemini_api_key_here' &&
      config.geminiApiKey.length > 10
  );
}

export function isClaudeConfigured() {
  return Boolean(
    config.anthropicApiKey &&
      config.anthropicApiKey !== 'your_anthropic_api_key_here' &&
      config.anthropicApiKey.length > 10
  );
}

export function getActiveProvider() {
  if (config.aiProvider === 'gemini') {
    return isGeminiConfigured() ? 'gemini' : null;
  }
  if (config.aiProvider === 'claude') {
    return isClaudeConfigured() ? 'claude' : null;
  }
  // Default 'auto': prefer Gemini free tier if configured, otherwise Claude
  if (isGeminiConfigured()) return 'gemini';
  if (isClaudeConfigured()) return 'claude';
  return null;
}

export function getActiveModel() {
  const provider = getActiveProvider();
  if (provider === 'gemini') return config.geminiModel;
  if (provider === 'claude') return config.claudeModel;
  return config.aiProvider === 'claude' ? config.claudeModel : config.geminiModel;
}

export function isAiConfigured() {
  return getActiveProvider() !== null;
}
