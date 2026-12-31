export default function LoadingState({
  title = 'Analysing client request',
  description = 'Identifying confirmed, unclear, and missing requirements, verifying exact quotes, and preparing your brief.',
}) {
  return (
    <div className="loading-panel" role="status" aria-live="polite">
      <div className="spinner" aria-hidden="true" />
      <p className="loading-title">{title}</p>
      <p className="loading-desc">{description}</p>
    </div>
  );
}
