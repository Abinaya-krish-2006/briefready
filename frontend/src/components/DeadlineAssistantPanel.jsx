import { useMemo, useState } from 'react';
import { analyzeDeadline } from '../utils/deadlineAnalyzer.js';

function formatReadableDate(isoValue) {
  if (!isoValue) return '';
  const match = isoValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoValue;
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dateObj.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function DeadlineAssistantPanel({
  originalRequest,
  requirements,
  brief,
  manualDeadline,
  onSaveManualDeadline,
}) {
  const [dateInput, setDateInput] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [copyStatus, setCopyStatus] = useState('');

  const info = useMemo(
    () =>
      analyzeDeadline({
        originalRequest,
        requirements,
        brief,
        manualDeadline,
      }),
    [originalRequest, requirements, brief, manualDeadline]
  );

  const badgeVariant =
    info.status === 'EXACT'
      ? 'confirmed'
      : info.status === 'UNCLEAR'
        ? 'unclear'
        : 'missing';

  const handleSave = () => {
    if (!dateInput) return;
    const formatted = formatReadableDate(dateInput);
    onSaveManualDeadline(formatted);
    setSaveNotice(`Saved "${formatted}" to Project Brief.`);
    window.setTimeout(() => setSaveNotice(''), 3000);
  };

  const handleClearManual = () => {
    onSaveManualDeadline('');
    setDateInput('');
    setSaveNotice('Manual deadline cleared.');
    window.setTimeout(() => setSaveNotice(''), 2500);
  };

  const handleCopyQuestion = async () => {
    if (!info.suggestedQuestion) return;
    try {
      await navigator.clipboard.writeText(info.suggestedQuestion);
      setCopyStatus('Copied!');
    } catch {
      const area = document.createElement('textarea');
      area.value = info.suggestedQuestion;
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
          Checks whether the client gave an <strong>exact date</strong>, a{' '}
          <strong>vague expression</strong> (like “ASAP”), or no deadline—and lets you confirm one
          manually without guessing timelines.
        </span>
      </div>

      <section className="panel" aria-label="Deadline detection summary">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Smart Deadline Assistant</h2>
            <span className="panel-meta">
              Detects exact, vague, missing, or contradictory delivery dates
            </span>
          </div>
          <span className={`status-badge ${badgeVariant}`}>
            <span className="status-dot" aria-hidden="true" />
            Deadline: {info.statusLabel}
          </span>
        </div>

        <div className="panel-body">
          <div className="deadline-overview-grid">
            <div>
              <div className="compare-label">Detected Deadline</div>
              <p className="deadline-value">
                {info.exactDateText
                  ? info.exactDateText
                  : info.detectedExpression
                    ? `“${info.detectedExpression}” (no exact date)`
                    : 'Not mentioned'}
              </p>
              <p className="req-explanation" style={{ marginTop: '6px' }}>
                {info.reason}
              </p>
            </div>

            <div className="deadline-manual-box">
              <label htmlFor="manual-deadline-input" className="input-label" style={{ display: 'block', marginBottom: '6px' }}>
                Set Confirmed Deadline Manually
              </label>
              <div className="deadline-input-row">
                <input
                  id="manual-deadline-input"
                  type="date"
                  className="select-control"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleSave}
                  disabled={!dateInput}
                >
                  Save to Brief
                </button>
                {manualDeadline && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={handleClearManual}
                  >
                    Clear
                  </button>
                )}
              </div>
              {saveNotice && (
                <div className="toast-inline" style={{ marginTop: '6px' }}>
                  {saveNotice}
                </div>
              )}
              <div className="panel-meta" style={{ marginTop: '6px' }}>
                Current brief deadline: <strong>{brief.deadline || 'To be confirmed'}</strong>
              </div>
            </div>
          </div>

          {info.suggestedQuestion && (
            <div className="scope-question-box" style={{ marginTop: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div>
                <strong>Suggested question for client:</strong> {info.suggestedQuestion}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                {copyStatus && <span className="toast-inline">{copyStatus}</span>}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleCopyQuestion}
                >
                  Copy Question
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {info.conflicts.length > 0 && (
        <section className="panel" aria-label="Deadline conflict warnings">
          <div className="panel-header">
            <h3 className="panel-title">Potential Requirement &amp; Deadline Conflicts</h3>
          </div>
          <div className="panel-body">
            <ul className="diff-items-list" style={{ gap: '8px' }}>
              {info.conflicts.map((conflict, idx) => (
                <li key={`conflict-${idx}`} className="conflict-warning-item">
                  {conflict}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {info.milestones.length > 0 && (
        <section className="panel" aria-label="Suggested milestone structure">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">Suggested Milestone Structure</h3>
              <span className="panel-meta">
                No delivery durations are assumed—assign exact dates once scope and deadline are confirmed
              </span>
            </div>
          </div>
          <div className="panel-body">
            <div className="milestone-list">
              {info.milestones.map((m) => (
                <div key={m.step} className="milestone-row">
                  <span className="step-number">{m.step}</span>
                  <div>
                    <div className="milestone-title">{m.title}</div>
                    <p className="req-explanation">{m.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
