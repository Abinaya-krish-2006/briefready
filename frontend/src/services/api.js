const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
const CLIENT_TIMEOUT_MS = 55000;

function buildUrl(path) {
  return API_BASE_URL ? `${API_BASE_URL}${path}` : path;
}

async function requestJson(path, options = {}) {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);

  try {
    const response = await fetch(buildUrl(path), {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      signal: controller.signal,
      ...options,
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const errObj = payload?.error || {};
      const error = new Error(
        errObj.message || `Request failed with status ${response.status}. Please try again.`
      );
      error.code = errObj.code || `HTTP_${response.status}`;
      error.retryable =
        typeof errObj.retryable === 'boolean'
          ? errObj.retryable
          : response.status >= 500 || response.status === 429;
      throw error;
    }

    if (!payload || typeof payload !== 'object') {
      const error = new Error('The server returned an empty or unreadable response.');
      error.code = 'INVALID_RESPONSE';
      error.retryable = true;
      throw error;
    }

    return payload;
  } catch (err) {
    if (err.name === 'AbortError') {
      const timeoutErr = new Error(
        'The request timed out while waiting for the server. Your message is preserved—please retry.'
      );
      timeoutErr.code = 'CLIENT_TIMEOUT';
      timeoutErr.retryable = true;
      throw timeoutErr;
    }

    if (err instanceof TypeError) {
      const networkErr = new Error(
        'Cannot reach the BRIEFREADY backend server. Make sure the backend is running on port 5000 and retry.'
      );
      networkErr.code = 'NETWORK_ERROR';
      networkErr.retryable = true;
      throw networkErr;
    }

    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function fetchHealth() {
  return requestJson('/api/health', { method: 'GET' });
}

export function analyzeRequest(clientMessage, outputLanguage = 'English') {
  return requestJson('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ clientMessage, outputLanguage }),
  });
}

export function analyzeReply({
  originalRequest,
  currentBrief,
  currentRequirements,
  clientReply,
}) {
  return requestJson('/api/analyze-reply', {
    method: 'POST',
    body: JSON.stringify({
      originalRequest,
      currentBrief,
      currentRequirements,
      clientReply,
    }),
  });
}

export function analyzeScopeCreep({
  baselineBrief,
  baselineRequirements,
  newRequest,
}) {
  return requestJson('/api/analyze-scope', {
    method: 'POST',
    body: JSON.stringify({
      baselineBrief,
      baselineRequirements,
      newRequest,
    }),
  });
}
