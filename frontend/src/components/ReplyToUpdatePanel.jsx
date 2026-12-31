import { useState } from 'react';
import { SAMPLE_REPLY } from '../data/sampleRequests.js';
import ErrorBanner from './ErrorBanner.jsx';
import LoadingState from './LoadingState.jsx';

const CHANGE_TYPE_LABELS = {
  new_confirmation: 'New confirmation',
  change: 'Changed requirement',
  contradiction: 'Contradiction',
  still_unclear: 'Still unclear',
};

export default function ReplyToUpdatePanel({
  originalRequest,
  replyText,
  onReplyTextChange,
  onAnalyzeReply,
  isLoading,
  error,
  onDismissError,
  replyAnalysis,
  changeDecisions,
  onDecideChange,
  replyHistory,
  maxLength = 15000,
}) {
  const [validationError, setValidationError] = useState('');

  const handleSubmit = () => {
    const trimmed = replyText.trim();
    if (!trimmed) {
      setValidationError('Please paste the client’s reply before comparing updates.');
      return;
    }
    if (trimmed.length < 3) {
      setValidationError('Please enter a longer client reply (at least 3 characters).');
      return;
    }
    if (replyText.length > maxLength) {
      setValidationError(
        `Reply exceeds the ${maxLength.toLocaleString()} character limit.`
      );
      return;
    }
    setValidationError('');
    onAnalyzeReply();
  };

  return (
    <div className="stack-lg">
      <div className="workflow-guide-bar" role="note">
        <span className="guide-pill">When to use</span>
        <span className="guide-text">
          Use this when the client <strong>replies to your questions</strong> so you can compare
          old vs new details before updating your brief.
        </span>
        <div className="mini-steps" aria-label="Reply-to-Update steps">
          <span className={`mini-step ${!replyAnalysis ? 'is-current' : 'is-done'}`}>
            1. Paste client reply
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className={`mini-step ${replyAnalysis ? 'is-current' : ''}`}>
            2. Compare side by side
          </span>
          <span className="mini-step-sep" aria-hidden="true">→</span>
          <span className="mini-step">3. Accept or reject</span>
        </div>
      </div>

      <section className="panel" aria-label="Reply-to-Update input">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Reply-to-Update</h2>
            <span className="panel-meta">
              Paste the client’s follow-up reply to compare changes before updating your brief
            </span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              onReplyTextChange(SAMPLE_REPLY.text);
              setValidationError('');
            }}
            disabled={isLoading}
          >
            Load sample reply (Test 8)
          </button>
        </div>

        <div className="panel-body">
          <label htmlFor="client-reply-input" className="input-label" style={{ display: 'block', marginBottom: '8px' }}>
            Client Follow-Up Reply
          </label>
          <textarea
            id="client-reply-input"
            className={`request-textarea ${validationError ? 'has-error' : ''}`}
            style={{ minHeight: '130px' }}
            placeholder="Paste the client's reply here. BRIEFREADY will detect new confirmations, changes, and contradictions side by side without overwriting anything automatically."
            value={replyText}
            onChange={(e) => {
              onReplyTextChange(e.target.value);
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
              {replyText.length.toLocaleString()} / {maxLength.toLocaleString()} characters
            </span>
            <div className="input-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  onReplyTextChange('');
                  setValidationError('');
                }}
                disabled={isLoading || !replyText}
              >
                Clear Reply
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={isLoading}
              >
                {isLoading ? 'Comparing reply…' : 'Compare with Brief'}
              </button>
            </div>
          </div>

          <details style={{ marginTop: '14px', fontSize: '13px', color: 'var(--color-text-muted)' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 500, color: 'var(--color-navy)' }}>
              View original client request (always preserved)
            </summary>
            <div
              style={{
                marginTop: '8px',
                padding: '12px 14px',
                background: 'var(--color-surface)',
                border: '1px solid var(--color-border)',
                borderRadius: '6px',
                whiteSpace: 'pre-wrap',
                color: 'var(--color-text)',
              }}
            >
              {originalRequest}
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
          title="Comparing client reply with project brief"
          description="Checking for newly confirmed details, changed scope, and contradictions while verifying exact reply quotes."
        />
      )}

      {!isLoading && replyAnalysis && (
        <section className="panel" aria-label="Proposed brief updates">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Proposed Updates for Review</h2>
              <span className="panel-meta">{replyAnalysis.replySummary}</span>
            </div>
            <div className="summary-counts">
              <span className="count-chip confirmed">
                {replyAnalysis.counts.newConfirmations} confirmed
              </span>
              <span className="count-chip">
                {replyAnalysis.counts.changes} changed
              </span>
              {replyAnalysis.counts.contradictions > 0 && (
                <span className="count-chip missing">
                  {replyAnalysis.counts.contradictions} contradiction
                </span>
              )}
            </div>
          </div>

          <div className="panel-body">
            {replyAnalysis.proposedChanges.length === 0 ? (
              <div className="empty-state">
                No changes, confirmations, or contradictions were found in this reply.
              </div>
            ) : (
              replyAnalysis.proposedChanges.map((change) => {
                const decision = changeDecisions[change.id] || 'pending';

                return (
                  <article
                    key={change.id}
                    className={`change-card ${
                      decision === 'accepted'
                        ? 'accepted'
                        : decision === 'rejected'
                          ? 'rejected'
                          : ''
                    }`}
                  >
                    <div className="change-header">
                      <div className="change-title-group">
                        <span className={`change-type-badge ${change.changeType}`}>
                          {CHANGE_TYPE_LABELS[change.changeType] || change.changeType}
                        </span>
                        <span className="change-title">{change.title}</span>
                      </div>
                      <span className="panel-meta">Section: {change.sectionLabel}</span>
                    </div>

                    <div className="compare-grid">
                      <div className="compare-col">
                        <div className="compare-label">Current brief / original</div>
                        <p className="compare-value">{change.previousValue}</p>
                        {change.previousQuoteVerified && change.previousQuote && (
                          <div className="compare-quote">“{change.previousQuote}”</div>
                        )}
                      </div>

                      <div className="compare-col">
                        <div className="compare-label">Proposed update from reply</div>
                        <p className="compare-value">{change.proposedValue}</p>
                        {change.replyQuoteVerified && change.replyQuote && (
                          <div className="compare-quote">“{change.replyQuote}”</div>
                        )}
                        {!change.replyQuoteVerified && (
                          <div
                            style={{
                              marginTop: '6px',
                              fontSize: '11.5px',
                              color: 'var(--color-text-muted)',
                            }}
                          >
                            No verbatim reply phrase verified.
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="change-footer">
                      <span className="change-impact">
                        <strong>Impact:</strong> {change.impactNote}
                      </span>

                      <div className="change-decision-actions">
                        {decision === 'pending' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              onClick={() => onDecideChange(change, 'rejected')}
                            >
                              Reject
                            </button>
                            <button
                              type="button"
                              className="btn btn-success-outline btn-sm"
                              onClick={() => onDecideChange(change, 'accepted')}
                            >
                              Accept &amp; Apply
                            </button>
                          </>
                        )}
                        {decision === 'accepted' && (
                          <>
                            <span className="toast-inline">Applied to brief</span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onDecideChange(change, 'pending')}
                            >
                              Undo
                            </button>
                          </>
                        )}
                        {decision === 'rejected' && (
                          <>
                            <span className="panel-meta">Rejected</span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onDecideChange(change, 'pending')}
                            >
                              Reconsider
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })
            )}

            {Array.isArray(replyAnalysis.remainingOpenQuestions) &&
              replyAnalysis.remainingOpenQuestions.length > 0 && (
                <div
                  style={{
                    marginTop: '18px',
                    padding: '14px 16px',
                    borderRadius: '6px',
                    background: 'var(--status-unclear-bg)',
                    border: '1px solid var(--status-unclear-border)',
                    fontSize: '13.5px',
                  }}
                >
                  <strong style={{ color: 'var(--status-unclear-text)' }}>
                    Still awaiting confirmation:
                  </strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: '18px', color: 'var(--color-text)' }}>
                    {replyAnalysis.remainingOpenQuestions.map((item, i) => (
                      <li key={`open-${i}`}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
          </div>
        </section>
      )}

      {replyHistory.length > 0 && (
        <section className="panel" aria-label="Reply audit history">
          <div className="panel-header">
            <h3 className="panel-title">Reviewed Replies ({replyHistory.length})</h3>
          </div>
          <div className="panel-body">
            {replyHistory.map((entry, idx) => (
              <div key={entry.id} className="reply-history-item">
                <div style={{ fontWeight: 600, color: 'var(--color-navy)', marginBottom: '4px' }}>
                  Reply {idx + 1} · {entry.acceptedCount} accepted, {entry.rejectedCount} rejected
                </div>
                <div style={{ color: 'var(--color-text-secondary)' }}>{entry.summary}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
