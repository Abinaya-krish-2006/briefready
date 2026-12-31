import { useMemo, useState } from 'react';
import { formatQuestionsAsText } from '../utils/briefExport.js';

const PRIORITY_FILTERS = ['ALL', 'High', 'Medium', 'Low'];

export default function QuestionsPanel({
  questions,
  onJumpToRequirement,
}) {
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [copyStatus, setCopyStatus] = useState('');

  const counts = useMemo(
    () => ({
      ALL: questions.length,
      High: questions.filter((q) => q.priority === 'High').length,
      Medium: questions.filter((q) => q.priority === 'Medium').length,
      Low: questions.filter((q) => q.priority === 'Low').length,
    }),
    [questions]
  );

  const visible = useMemo(() => {
    if (priorityFilter === 'ALL') return questions;
    return questions.filter((q) => q.priority === priorityFilter);
  }, [questions, priorityFilter]);

  const handleCopy = async () => {
    const formatted = formatQuestionsAsText(visible);
    try {
      await navigator.clipboard.writeText(formatted);
      setCopyStatus('Copied!');
    } catch {
      // Fallback for browsers without clipboard permission
      const area = document.createElement('textarea');
      area.value = formatted;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopyStatus('Copied!');
    }
    window.setTimeout(() => setCopyStatus(''), 2500);
  };

  return (
    <section className="panel" aria-label="Impact-ranked clarification questions">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Impact-Ranked Clarification Questions</h2>
          <span className="panel-meta">
            Ordered by impact on scope, cost, and delivery deadline
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {copyStatus && <span className="toast-inline">{copyStatus}</span>}
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleCopy}
            disabled={visible.length === 0}
          >
            Copy Questions
          </button>
        </div>
      </div>

      <div className="panel-body">
        {questions.length > 0 && (
          <div className="filter-bar">
            <div className="filter-pills" role="group" aria-label="Filter questions by priority">
              {PRIORITY_FILTERS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`filter-pill ${priorityFilter === level ? 'is-active' : ''}`}
                  onClick={() => setPriorityFilter(level)}
                >
                  {level === 'ALL' ? 'All priorities' : `${level} priority`} ({counts[level]})
                </button>
              ))}
            </div>
          </div>
        )}

        {visible.length === 0 ? (
          <div className="empty-state">
            No clarification questions for this selection.
          </div>
        ) : (
          <div className="questions-list">
            {visible.map((q, idx) => {
              const priorityClass = q.priority.toLowerCase();
              const impacts = Array.isArray(q.impactAreas) ? q.impactAreas : ['Scope'];

              return (
                <article key={q.id} className="question-row">
                  <div className="question-top">
                    <span className={`priority-badge ${priorityClass}`}>
                      {idx + 1}. {q.priority} Priority
                    </span>
                    {impacts.map((area) => (
                      <span key={`${q.id}-${area}`} className="impact-chip">
                        {area}
                      </span>
                    ))}
                  </div>

                  <h3 className="question-text">{q.question}</h3>
                  <p className="question-reason">
                    <strong>Why it matters:</strong> {q.reason}
                  </p>

                  {q.relatedRequirementTitle && (
                    <div className="question-link">
                      Related requirement:{' '}
                      {q.relatedRequirementId && onJumpToRequirement ? (
                        <button
                          type="button"
                          className="btn-ghost"
                          style={{
                            border: 'none',
                            padding: 0,
                            color: 'var(--color-blue)',
                            fontSize: 'inherit',
                            fontWeight: 500,
                            cursor: 'pointer',
                            textDecoration: 'underline',
                          }}
                          onClick={() => onJumpToRequirement(q.relatedRequirementId)}
                        >
                          {q.relatedRequirementTitle}
                        </button>
                      ) : (
                        <strong>{q.relatedRequirementTitle}</strong>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
