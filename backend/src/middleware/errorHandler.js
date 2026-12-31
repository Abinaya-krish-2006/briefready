import { AppError } from './security.js';

export function errorHandler(err, _req, res, _next) {
  // Handle invalid JSON bodies from express.json()
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'MALFORMED_JSON',
        message: 'The request could not be read as valid JSON.',
        retryable: false,
      },
    });
  }

  if (err?.type === 'entity.too.large') {
    return res.status(413).json({
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The submitted message is too large. Please shorten it and try again.',
        retryable: false,
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        retryable: err.retryable,
      },
    });
  }

  // Log unexpected errors server-side only without returning internal details
  console.error('[BRIEFREADY ERROR]', err?.name || 'Error', err?.message || 'Unknown error');

  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred. Please try again.',
      retryable: true,
    },
  });
}
