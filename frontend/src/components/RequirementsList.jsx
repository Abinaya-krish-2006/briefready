import { useMemo, useState } from 'react';
import StatusBadge from './StatusBadge.jsx';

const CATEGORY_LABELS = {
  project_type: 'Project Type',
  deliverables: 'Deliverables',
  features: 'Features',
  design: 'Design',
  constraints: 'Constraints',
  deadline: 'Deadline',
  responsibilities: 'Responsibilities',
  content: 'Content',
  missing_info: 'Missing Info',
};

const FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'UNCLEAR', label: 'Unclear' },
  { key: 'MISSING', label: 'Missing' },
];

export default function RequirementsList({
  requirements,
  selectedId,
  onSelectRequirement,
}) {
  const [statusFilter, setStatusFilter] = useState('ALL');

  const counts = useMemo(
    () => ({
      ALL: requirements.length,
      CONFIRMED: requirements.filter((r) => r.status === 'CONFIRMED').length,
      UNCLEAR: requirements.filter((r) => r.status === 'UNCLEAR').length,
      MISSING: requirements.filter((r) => r.status === 'MISSING').length,
    }),
    [requirements]
  );

  const visible = useMemo(() => {
    if (statusFilter === 'ALL') return requirements;
    return requirements.filter((r) => r.status === statusFilter);
  }, [requirements, statusFilter]);

  return (
    <section className="panel" aria-label="Extracted requirements">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Extracted Requirements</h2>
          <span className="panel-meta">
            Click any requirement to check its exact source phrase
          </span>
        </div>
      </div>

      <div className="panel-body">
        <div className="filter-bar">
          <div className="filter-pills" role="group" aria-label="Filter requirements by status">
            {FILTERS.map((filter) => (
              <button
                key={filter.key}
                type="button"
                className={`filter-pill ${statusFilter === filter.key ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(filter.key)}
              >
                {filter.label} ({counts[filter.key]})
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <div className="empty-state">
            No requirements match the selected status filter.
          </div>
        ) : (
          <div className="req-list">
            {visible.map((req) => {
              const isSelected = req.id === selectedId;
              const variant = req.status.toLowerCase();
              const quotes =
                Array.isArray(req.sourceQuotes) && req.sourceQuotes.length > 0
                  ? req.sourceQuotes
                  : req.sourceQuote
                    ? [req.sourceQuote]
                    : [];

              return (
                <button
                  key={req.id}
                  type="button"
                  className={`req-item ${variant} ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => onSelectRequirement(req)}
                  aria-pressed={isSelected}
                >
                  <div className="req-item-top">
                    <span className="req-category">
                      {CATEGORY_LABELS[req.category] || req.category}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {req.contradiction && (
                        <span className="contradiction-tag">Contradiction</span>
                      )}
                      <StatusBadge status={req.status} />
                    </div>
                  </div>

                  <h3 className="req-title">{req.title}</h3>
                  <p className="req-explanation">{req.explanation}</p>

                  {req.translationNote && (
                    <div className="req-missing-note" style={{ color: 'var(--status-unclear-text)' }}>
                      <strong>Translation review:</strong> {req.translationNote}
                    </div>
                  )}

                  {req.status === 'MISSING' ? (
                    <div className="req-missing-note">
                      Not mentioned in the original message — no source quote.
                    </div>
                  ) : req.quoteVerified && quotes.length > 0 ? (
                    <div className="req-quotes">
                      {quotes.map((quote, idx) => (
                        <span key={`${req.id}-q-${idx}`} className="req-quote-box">
                          <span className="req-quote-tag">
                            {quotes.length > 1 ? `Quote ${idx + 1}` : 'Source'}
                          </span>
                          “{quote}”
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="req-missing-note">
                      {req.quoteWarning || 'No verbatim quotation verified in the original text.'}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
