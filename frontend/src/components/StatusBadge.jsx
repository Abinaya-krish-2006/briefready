const LABELS = {
  CONFIRMED: 'Confirmed',
  UNCLEAR: 'Unclear',
  MISSING: 'Missing',
};

export default function StatusBadge({ status }) {
  const normalized = String(status || 'UNCLEAR').toUpperCase();
  const variant =
    normalized === 'CONFIRMED'
      ? 'confirmed'
      : normalized === 'MISSING'
        ? 'missing'
        : 'unclear';

  return (
    <span className={`status-badge ${variant}`}>
      <span className="status-dot" aria-hidden="true" />
      {LABELS[normalized] || normalized}
    </span>
  );
}
