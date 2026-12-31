import { useMemo, useState } from 'react';
import { compareBriefVersions } from '../utils/briefDiff.js';
import ErrorBanner from './ErrorBanner.jsx';
import LoadingState from './LoadingState.jsx';

const STATUS_LABELS = {
  added: 'Added',
  removed: 'Removed',
  modified: 'Modified',
  unchanged: 'Unchanged',
};

const SAMPLE_UPDATED_REQUEST = {
  label: 'Test 3 — Portfolio + project gallery',
  text: 'Build a portfolio website with a project gallery.',
};

export default function CompareChangesPanel({
  currentBrief,
  currentRequest,
  updatedRequestText,
  onUpdatedRequestChange,
  onGenerateComparison,
  isLoading,
  error,
  onDismissError,
  pendingComparison,
  onAcceptChanges,
  onDiscardComparison,
  versionHistory,
  onRestoreVersion,
  maxLength = 15000,
}) {
  const [validationError, setValidationError] = useState('');
  const [filterMode, setFilterMode] = useState('ALL');

  const diff = useMemo(() => {
    if (!pendingComparison?.analysis?.projectBrief) return null;
    return compareBriefVersions(currentBrief, pendingComparison.analysis.projectBrief);
  }, [currentBrief, pendingComparison]);

  const visibleSections = useMemo(() => {
    if (!diff) return [];
    if (filterMode === 'CHANGED') {
      return diff.sections.filter((s) => s.status !== 'unchanged');
    }
    if (filterMode === 'UNCHANGED') {
      return diff.sections.filter((s) => s.status === 'unchanged');
    }
    return diff.sections;
  }, [diff, filterMode]);

  const handleSubmit = () => {
    const trimmed = updatedRequestText.trim();
    if (!trimmed) {
      setValidationError('Please paste an updated client request or requirement to compare.');
      return;
    }
    if (trimmed.length < 3) {
      setValidationError('Please enter at least 3 characters.');
      return;
    }
    if (updatedRequestText.length > maxLength) {
      setValidationError(
        `Request exceeds the ${maxLength.toLocaleString()} character limit.`
      );
      return;
    }
    setValidationError('');
    onGenerateComparison();
  };

  return (
    <div className="stack-lg">
      <div className="workflow-guide-bar" role="note">
        <span className="guide-pill">When to use</span>
        <span className="guide-text">
          Use this to compare your <strong>previous brief</strong> against a full{' '}
          <strong>updated brief</strong> side by side before accepting changes.
        </span>
        <div className="mini-steps" aria-label="Compare changes steps">
          <span className={`mini-step ${!pendingComparison ? 'is-current' : 'is-done'}`}>
            1. Paste updated request
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className={`mini-step ${pendingComparison ? 'is-current' : ''}`}>
            2. Review Before &amp; After
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className="mini-step">3. Accept or restore</span>
        </div>
      </div>

      <section className="panel" aria-label="Updated client requirement input">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Before &amp; After Comparison</h2>
            <span className="panel-meta">
              Your current brief is preserved safely until you click Accept Changes
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={isLoading}
            onClick={() => {
              onUpdatedRequestChange(SAMPLE_UPDATED_REQUEST.text);
              setValidationError('');
            }}
          >
            {SAMPLE_UPDATED_REQUEST.label}
          </button>
        </div>

        <div className="panel-body">
          <label
            htmlFor="compare-updated-request"
            className="input-label"
            style={{ display: 'block', marginBottom: '8px' }}
          >
            Updated Client Request / Revised Message
          </label>
          <textarea
            id="compare-updated-request"
            className={`request-textarea ${validationError ? 'has-error' : ''}`}
            style={{ minHeight: '120px' }}
            placeholder="Paste the updated requirement or revised client message here to generate a side-by-side Before & After brief comparison."
            value={updatedRequestText}
            onChange={(e) => {
              onUpdatedRequestChange(e.target.value);
              if (validationError) setValidationError('');
            }}
            disabled={isLoading}
          />
          {validationError && (
            <p className="input-error-text" role="alert">
              {validationError}
            </p>
          )}

          <div className="input-footer">
            <span className="char-counter">
              {updatedRequestText.length.toLocaleString()} / {maxLength.toLocaleString()} characters
            </span>
            <div className="input-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  onUpdatedRequestChange('');
                  setValidationError('');
                }}
                disabled={isLoading || !updatedRequestText}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? 'Generating comparison…' : 'Compare Before & After'}
              </button>
            </div>
          </div>

          <details style={{ marginTop: '14px', fontSize: '13px', color: 'var(--color-text-muted)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 500, color: 'var(--color-navy)' }}>
              View current (Before) client request
            </summary>
            <div className="ai-original-box" style={{ marginTop: '8px' }}>
              {currentRequest}
            </div>
          </details>
        </div>
      </section>

      <ErrorBanner
        error={error}
        onRetry={handleSubmit}
        onDismiss={onDismissError}
        retryLabel="Retry comparison"
      />

      {isLoading && (
        <LoadingState
          title="Building updated brief for comparison"
          description="Analysing the new request so you can review every change before applying it."
        />
      )}

      {!isLoading && pendingComparison && diff && (
        <section className="panel" aria-label="Before and After brief diff">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Before vs After Brief</h2>
              <span className="panel-meta">
                Review added, removed, modified, and unchanged sections before overwriting your current brief
              </span>
            </div>
            <div className="brief-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onDiscardComparison}
              >
                Discard
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={onAcceptChanges}
              >
                Accept Changes
              </button>
            </div>
          </div>

          <div className="panel-body">
            <div className="summary-counts" style={{ marginBottom: '16px' }}>
              <span className="count-chip confirmed">{diff.counts.added} Added</span>
              <span className="count-chip unclear">{diff.counts.modified} Modified</span>
              <span className="count-chip missing">{diff.counts.removed} Removed</span>
              <span className="count-chip">{diff.counts.unchanged} Unchanged</span>
            </div>

            <div className="filter-bar">
              <div className="filter-pills" role="group" aria-label="Filter compared sections">
                <button
                  type="button"
                  className={`filter-pill ${filterMode === 'ALL' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('ALL')}
                >
                  All sections ({diff.sections.length})
                </button>
                <button
                  type="button"
                  className={`filter-pill ${filterMode === 'CHANGED' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('CHANGED')}
                >
                  Changed only ({diff.counts.changedSections})
                </button>
                <button
                  type="button"
                  className={`filter-pill ${filterMode === 'UNCHANGED' ? 'is-active' : ''}`}
                  onClick={() => setFilterMode('UNCHANGED')}
                >
                  Unchanged ({diff.sections.length - diff.counts.changedSections})
                </button>
              </div>
            </div>

            {visibleSections.length === 0 ? (
              <div className="empty-state">No sections match this filter.</div>
            ) : (
              <div className="diff-list">
                {visibleSections.map((section) => (
                  <article key={section.key} className={`diff-card ${section.status}`}>
                    <div className="diff-card-header">
                      <span className="change-title">{section.label}</span>
                      <span className={`diff-badge ${section.status}`}>
                        {STATUS_LABELS[section.status]}
                      </span>
                    </div>

                    <div className="compare-grid">
                      <div className="compare-col">
                        <div className="compare-label">Before (Current Brief)</div>
                        {section.isList ? (
                          <ul className="diff-items-list">
                            {section.beforeDisplay.map((item, i) => {
                              const isRemoved = section.removed.includes(item);
                              return (
                                <li
                                  key={`${section.key}-b-${i}`}
                                  className={isRemoved ? 'diff-line-removed' : ''}
                                >
                                  {isRemoved ? '− ' : ''}
                                  {item}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="compare-value">{section.beforeDisplay}</p>
                        )}
                      </div>

                      <div className="compare-col">
                        <div className="compare-label">After (Updated Brief)</div>
                        {section.isList ? (
                          <ul className="diff-items-list">
                            {section.afterDisplay.map((item, i) => {
                              const isAdded = section.added.includes(item);
                              return (
                                <li
                                  key={`${section.key}-a-${i}`}
                                  className={isAdded ? 'diff-line-added' : ''}
                                >
                                  {isAdded ? '+ ' : ''}
                                  {item}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="compare-value">{section.afterDisplay}</p>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {versionHistory.length > 0 && (
        <section className="panel" aria-label="Previous brief versions">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Previous Versions ({versionHistory.length})</h3>
              <span className="panel-meta">
                Return to any earlier brief version saved in this session
              </span>
            </div>
          </div>
          <div className="panel-body">
            {versionHistory
              .slice()
              .reverse()
              .map((version) => (
                <div
                  key={version.id}
                  className="reply-history-item"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--color-navy)' }}>
                      {version.label} · Saved at{' '}
                      {new Date(version.savedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                    <div style={{ color: 'var(--color-text-secondary)', fontSize: '12.5px' }}>
                      {version.brief.projectOverview || 'Project overview not specified'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRestoreVersion(version.id)}
                  >
                    Restore This Version
                  </button>
                </div>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
