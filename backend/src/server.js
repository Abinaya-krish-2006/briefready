import { createApp } from './app.js';
import { config, getActiveModel, getActiveProvider, isAiConfigured } from './config/env.js';

const app = createApp();

app.listen(config.port, () => {
  const provider = getActiveProvider();
  const label =
    provider === 'gemini'
      ? 'Google Gemini (free tier supported)'
      : provider === 'claude'
        ? 'Anthropic Claude'
        : 'NONE';

  console.log(`BRIEFREADY backend running on http://localhost:${config.port}`);
  console.log(`Active AI provider: ${label}`);
  console.log(`Model: ${getActiveModel()}`);
  console.log(
    `AI API key configured: ${
      isAiConfigured()
        ? 'YES'
        : 'NO (set GEMINI_API_KEY or ANTHROPIC_API_KEY in backend/.env)'
    }`
  );
  console.log(`Allowed CORS origin(s): ${config.allowedOrigin.join(', ')}`);
});
