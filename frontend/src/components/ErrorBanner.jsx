export default function ErrorBanner({ error, onRetry, onDismiss, retryLabel = 'Retry' }) {
  if (!error) return null;

  return (
    <div className="error-banner" role="alert">
      <div>
        <div className="error-banner-title">Could not complete analysis</div>
        <p>{error.message}</p>
      </div>
      <div className="error-actions">
        {error.retryable && onRetry && (
          <button type="button" className="btn btn-sm btn-danger-outline" onClick={onRetry}>
            {retryLabel}
          </button>
        )}
        {onDismiss && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={onDismiss}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
