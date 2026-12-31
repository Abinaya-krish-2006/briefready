import { useMemo, useState } from 'react';
import ErrorBanner from './ErrorBanner.jsx';
import LoadingState from './LoadingState.jsx';

const SCOPE_LABELS = {
  WITHIN_SCOPE: 'Within Scope',
  NEW_SCOPE: 'New Scope',
  MODIFIED_SCOPE: 'Modified Scope',
  NEEDS_CLARIFICATION: 'Needs Clarification',
};

const SCOPE_FILTERS = [
  { key: 'ALL', label: 'All' },
  { key: 'NEW_SCOPE', label: 'New Scope' },
  { key: 'MODIFIED_SCOPE', label: 'Modified Scope' },
  { key: 'NEEDS_CLARIFICATION', label: 'Needs Clarification' },
  { key: 'WITHIN_SCOPE', label: 'Within Scope' },
];

const SCOPE_SAMPLES = [
  {
    id: 'scope-test-1',
    label: 'Test 1 — New scope (payments & login)',
    text: 'Can you also add online payment and customer login?',
  },
  {
    id: 'scope-test-2',
    label: 'Test 2 — Minor modification (button text)',
    text: 'Change the contact form button text to Send Message.',
  },
];

function formatScopeReport(result) {
  const lines = ['Scope Creep Analysis Summary', ''];
  lines.push(result.summary);
  if (result.scopeWarning) {
    lines.push('', `Warning: ${result.scopeWarning}`);
  }
  lines.push('');
  result.items.forEach((item, idx) => {
    lines.push(`${idx + 1}. [${SCOPE_LABELS[item.classification] || item.classification}] ${item.title}`);
    lines.push(`   Why: ${item.explanation}`);
    if (item.potentialImpact) {
      lines.push(`   Potential impact: ${item.potentialImpact}`);
    }
    if (item.clarificationQuestion) {
      lines.push(`   Question: ${item.clarificationQuestion}`);
    }
    lines.push('');
  });
  return lines.join('\n').trim() + '\n';
}

export default function ScopeCreepPanel({
  hasBrief,
  baselineScope,
  onApproveBaseline,
  newRequestText,
  onNewRequestChange,
  onAnalyzeScope,
  isLoading,
  error,
  onDismissError,
  scopeResult,
  maxLength = 15000,
}) {
  const [validationError, setValidationError] = useState('');
  const [filterKey, setFilterKey] = useState('ALL');
  const [copyStatus, setCopyStatus] = useState('');

  const counts = useMemo(() => {
    const items = scopeResult?.items || [];
    return {
      ALL: items.length,
      WITHIN_SCOPE: items.filter((i) => i.classification === 'WITHIN_SCOPE').length,
      NEW_SCOPE: items.filter((i) => i.classification === 'NEW_SCOPE').length,
      MODIFIED_SCOPE: items.filter((i) => i.classification === 'MODIFIED_SCOPE').length,
      NEEDS_CLARIFICATION: items.filter((i) => i.classification === 'NEEDS_CLARIFICATION').length,
    };
  }, [scopeResult]);

  const visibleItems = useMemo(() => {
    const items = scopeResult?.items || [];
    if (filterKey === 'ALL') return items;
    return items.filter((i) => i.classification === filterKey);
  }, [scopeResult, filterKey]);

  const handleSubmit = () => {
    if (!baselineScope) {
      setValidationError('Please approve the current brief as your baseline scope first.');
      return;
    }
    const trimmed = newRequestText.trim();
    if (!trimmed) {
      setValidationError('Please paste a new client request or change request to compare.');
      return;
    }
    if (trimmed.length < 3) {
      setValidationError('Please enter at least 3 characters.');
      return;
    }
    if (newRequestText.length > maxLength) {
      setValidationError(
        `Request exceeds the ${maxLength.toLocaleString()} character limit.`
      );
      return;
    }
    setValidationError('');
    onAnalyzeScope();
  };

  const handleCopyReport = async () => {
    if (!scopeResult) return;
    const text = formatScopeReport(scopeResult);
    try {
      await navigator.clipboard.writeText(text);
      setCopyStatus('Copied!');
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopyStatus('Copied!');
    }
    window.setTimeout(() => setCopyStatus(''), 2500);
  };

  return (
    <div className="stack-lg">
      <div className="workflow-guide-bar" role="note">
        <span className="guide-pill">When to use</span>
        <span className="guide-text">
          Use this <strong>after you agree on a plan</strong> to check if a new client message asks
          for extra work outside the approved scope.
        </span>
        <div className="mini-steps" aria-label="Scope analysis steps">
          <span className={`mini-step ${baselineScope ? 'is-done' : 'is-current'}`}>
            1. Lock brief
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className={`mini-step ${baselineScope && !scopeResult ? 'is-current' : scopeResult ? 'is-done' : ''}`}>
            2. Paste new request
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className={`mini-step ${scopeResult ? 'is-current' : ''}`}>
            3. Review labels
          </span>
        </div>
      </div>

      <section className="panel" aria-label="Approved baseline scope">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Approved Baseline Scope</h2>
            <span className="panel-meta">
              Lock your current project brief as the reference baseline before checking new requests
            </span>
          </div>
          {hasBrief && (
            <button
              type="button"
              className={baselineScope ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm'}
              onClick={onApproveBaseline}
              disabled={isLoading}
            >
              {baselineScope ? 'Update Baseline from Brief' : 'Approve Current Brief as Baseline'}
            </button>
          )}
        </div>

        <div className="panel-body">
          {!baselineScope ? (
            <div className="empty-state">
              No baseline scope approved yet. Review your <strong>Project Brief</strong> and click{' '}
              <strong>Approve Current Brief as Baseline</strong> to start detecting scope creep.
            </div>
          ) : (
            <div className="baseline-summary-strip">
              <div>
                <span className="scope-badge within_scope">Baseline Approved</span>
                <p className="baseline-overview">
                  {baselineScope.brief.projectOverview || 'Project overview not specified'}
                </p>
                <div className="panel-meta">
                  Saved at {new Date(baselineScope.approvedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {' · '}
                  {(baselineScope.brief.deliverables || []).filter((d) => d.toLowerCase() !== 'to be confirmed').length} deliverable(s),{' '}
                  {(baselineScope.brief.features || []).filter((f) => f.toLowerCase() !== 'to be confirmed').length} feature(s)
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="panel" aria-label="Check new request for scope creep">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Scope Creep Detector</h2>
            <span className="panel-meta">
              Compare a new client request or change request against your approved baseline
            </span>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {SCOPE_SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isLoading}
                onClick={() => {
                  onNewRequestChange(sample.text);
                  setValidationError('');
                }}
              >
                {sample.label}
              </button>
            ))}
          </div>
        </div>

        <div className="panel-body">
          <label
            htmlFor="scope-new-request"
            className="input-label"
            style={{ display: 'block', marginBottom: '8px' }}
          >
            New Client Request / Change Request
          </label>
          <textarea
            id="scope-new-request"
            className={`request-textarea ${validationError ? 'has-error' : ''}`}
            style={{ minHeight: '125px' }}
            placeholder="Paste the client's new message or change request here (for example: 'Can you also add online payment and customer login?')."
            value={newRequestText}
            onChange={(e) => {
              onNewRequestChange(e.target.value);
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
              {newRequestText.length.toLocaleString()} / {maxLength.toLocaleString()} characters
            </span>
            <div className="input-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  onNewRequestChange('');
                  setValidationError('');
                }}
                disabled={isLoading || !newRequestText}
              >
                Clear
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={isLoading || !baselineScope}
              >
                {isLoading ? 'Checking scope…' : 'Check for Scope Creep'}
              </button>
            </div>
          </div>
        </div>
      </section>

      <ErrorBanner
        error={error}
        onRetry={handleSubmit}
        onDismiss={onDismissError}
        retryLabel="Retry scope check"
      />

      {isLoading && (
        <LoadingState
          title="Comparing new request against approved scope"
          description="Identifying within-scope items, new scope additions, modifications, and clarification questions."
        />
      )}

      {!isLoading && scopeResult && (
        <section className="panel" aria-label="Scope analysis results">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Scope Comparison Results</h2>
              <span className="panel-meta">{scopeResult.summary}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {copyStatus && <span className="toast-inline">{copyStatus}</span>}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyReport}
              >
                Copy Summary
              </button>
            </div>
          </div>

          <div className="panel-body">
            {scopeResult.hasScopeCreep && scopeResult.scopeWarning && (
              <div className="scope-warning-banner" role="alert">
                <strong>Scope Impact Notice:</strong> {scopeResult.scopeWarning}
              </div>
            )}

            <div className="filter-bar">
              <div className="filter-pills" role="group" aria-label="Filter scope items">
                {SCOPE_FILTERS.map((filter) => (
                  <button
                    key={filter.key}
                    type="button"
                    className={`filter-pill ${filterKey === filter.key ? 'is-active' : ''}`}
                    onClick={() => setFilterKey(filter.key)}
                  >
                    {filter.label} ({counts[filter.key]})
                  </button>
                ))}
              </div>
            </div>

            {visibleItems.length === 0 ? (
              <div className="empty-state">
                No items match this scope label filter.
              </div>
            ) : (
              <div className="req-list">
                {visibleItems.map((item) => {
                  const variant = item.classification.toLowerCase();
                  return (
                    <article key={item.id} className={`scope-item ${variant}`}>
                      <div className="req-item-top">
                        <span className="req-category">
                          Baseline: {item.baselineReference}
                        </span>
                        <span className={`scope-badge ${variant}`}>
                          {SCOPE_LABELS[item.classification] || item.classification}
                        </span>
                      </div>

                      <h3 className="req-title">{item.title}</h3>
                      <p className="req-explanation">{item.explanation}</p>

                      <p className="scope-meta-line">
                        <strong>Potential impact:</strong> {item.potentialImpact}
                      </p>

                      {item.quoteVerified && item.sourceQuote && (
                        <div className="req-quotes">
                          <span className="req-quote-box">
                            <span className="req-quote-tag">New Request</span>
                            “{item.sourceQuote}”
                          </span>
                        </div>
                      )}

                      {item.clarificationQuestion && (
                        <div className="scope-question-box">
                          <strong>Suggested question for client:</strong>{' '}
                          {item.clarificationQuestion}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}

            {Array.isArray(scopeResult.removedFromScope) &&
              scopeResult.removedFromScope.length > 0 && (
                <div className="scope-removed-box">
                  <strong>Baseline requirements requested to be removed:</strong>
                  <ul>
                    {scopeResult.removedFromScope.map((rem) => (
                      <li key={rem.id}>
                        <strong>{rem.title}:</strong> {rem.reason}
                        {rem.quoteVerified && rem.sourceQuote ? ` (“${rem.sourceQuote}”)` : ''}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </section>
      )}
    </div>
  );
}
