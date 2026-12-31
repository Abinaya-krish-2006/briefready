import { createApp } from './app.js';
import { config, getActiveModel, getActiveProvider, isAiConfigured } from './config/env.js';

const app = createApp();

const server = app.listen(config.port, (err) => {
  if (err) {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${config.port} is already in use. Another BRIEFREADY backend (or app) is already running.`
      );
      console.error(
        'Either keep using the existing server, stop it first, or set a different PORT in backend/.env.'
      );
    } else {
      console.error('Failed to start BRIEFREADY backend:', err.message);
    }
    process.exit(1);
  }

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

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(
      `Port ${config.port} is already in use. Another BRIEFREADY backend (or app) is already running.`
    );
    console.error(
      'Either keep using the existing server, stop it first, or set a different PORT in backend/.env.'
    );
  } else {
    console.error('Server error:', err.message);
  }
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => process.exit(0));
  });
}
