import { useEffect, useMemo, useRef } from 'react';
import { buildHighlightSegments } from '../utils/highlightUtils.js';

export default function OriginalSourcePanel({
  originalRequest,
  selectedRequirement,
  onClearSelection,
}) {
  const firstMarkRef = useRef(null);

  const verifiedSpans = useMemo(() => {
    if (!selectedRequirement || !selectedRequirement.quoteVerified) {
      return [];
    }
    return Array.isArray(selectedRequirement.verifiedSpans)
      ? selectedRequirement.verifiedSpans
      : [];
  }, [selectedRequirement]);

  const segments = useMemo(
    () => buildHighlightSegments(originalRequest, verifiedSpans),
    [originalRequest, verifiedSpans]
  );

  useEffect(() => {
    if (selectedRequirement && verifiedSpans.length > 0 && firstMarkRef.current) {
      firstMarkRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [selectedRequirement, verifiedSpans.length]);

  const statusClass =
    selectedRequirement?.status === 'CONFIRMED'
      ? 'confirmed'
      : selectedRequirement?.status === 'UNCLEAR'
        ? 'unclear'
        : '';

  return (
    <aside className="panel sticky-panel" aria-label="Original client message">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Original Client Message</h2>
          <span className="panel-meta">Exact text preserved for quote verification</span>
        </div>
        {selectedRequirement && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={onClearSelection}>
            Clear highlight
          </button>
        )}
      </div>

      <div className="panel-body">
        {selectedRequirement && selectedRequirement.quoteVerified && verifiedSpans.length > 0 && (
          <div className="source-connection-banner">
            <span>
              Highlighting exact source for <strong>{selectedRequirement.title}</strong>
              {verifiedSpans.length > 1 ? ` (${verifiedSpans.length} phrases)` : ''}
            </span>
          </div>
        )}

        {selectedRequirement && selectedRequirement.status === 'MISSING' && (
          <div className="source-empty-note">
            <strong>{selectedRequirement.title}</strong> is marked Missing—it does not appear in
            the original message, so no phrase is highlighted.
          </div>
        )}

        {selectedRequirement &&
          selectedRequirement.status !== 'MISSING' &&
          !selectedRequirement.quoteVerified && (
            <div className="source-empty-note">
              No verbatim matching phrase could be verified in the original text for{' '}
              <strong>{selectedRequirement.title}</strong>.
            </div>
          )}

        <div className="source-text-box" data-testid="original-source-text">
          {segments.map((segment) => {
            if (segment.type === 'mark') {
              const isFirst = segment.spanIndex === 0;
              return (
                <mark
                  key={segment.key}
                  ref={isFirst ? firstMarkRef : null}
                  className={`source-mark ${statusClass} active`}
                >
                  {segment.text}
                </mark>
              );
            }
            return <span key={segment.key}>{segment.text}</span>;
          })}
        </div>

        <p className="source-hint">
          Select any Confirmed or Unclear requirement to highlight its exact matching phrase.
        </p>
      </div>
    </aside>
  );
}
