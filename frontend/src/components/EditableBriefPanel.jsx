import { useState } from 'react';
import {
  BRIEF_FIELDS,
  briefValueToText,
  formatBriefAsMarkdown,
  textToBriefValue,
  triggerFileDownload,
} from '../utils/briefExport.js';

export default function EditableBriefPanel({
  brief,
  originalBrief,
  fieldMeta,
  summary,
  baselineApproved,
  onApproveBaseline,
  onDownloadPdf,
  onFieldChange,
  onRevertField,
  onResetAll,
}) {
  const [copyStatus, setCopyStatus] = useState('');
  const [expandedOriginals, setExpandedOriginals] = useState({});
  const [confirmingReset, setConfirmingReset] = useState(false);

  const editedCount = Object.values(fieldMeta).filter(Boolean).length;

  const toggleOriginal = (key) => {
    setExpandedOriginals((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    const markdown = formatBriefAsMarkdown(brief, { summary, fieldMeta });
    try {
      await navigator.clipboard.writeText(markdown);
      setCopyStatus('Brief copied!');
    } catch {
      const area = document.createElement('textarea');
      area.value = markdown;
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopyStatus('Brief copied!');
    }
    window.setTimeout(() => setCopyStatus(''), 2500);
  };

  const handleDownload = (format) => {
    const content = formatBriefAsMarkdown(brief, { summary, fieldMeta });
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'txt') {
      const plain = content.replace(/^#+\s*/gm, '').replace(/\*\((.*?)\)\*/g, '($1)');
      triggerFileDownload(plain, `project-brief-${stamp}.txt`, 'text/plain;charset=utf-8');
    } else {
      triggerFileDownload(
        content,
        `project-brief-${stamp}.md`,
        'text/markdown;charset=utf-8'
      );
    }
  };

  const handleConfirmReset = () => {
    onResetAll();
    setExpandedOriginals({});
    setConfirmingReset(false);
  };

  return (
    <section className="panel" aria-label="Editable project brief">
      <div className="panel-header brief-toolbar">
        <div>
          <h2 className="panel-title">Editable Project Brief</h2>
          <span className="panel-meta">
            {editedCount > 0
              ? `${editedCount} section${editedCount === 1 ? '' : 's'} edited`
              : 'Click any section to edit'}
          </span>
        </div>

        <div className="brief-actions">
          {copyStatus && <span className="toast-inline">{copyStatus}</span>}

          {onApproveBaseline && (
            <button
              type="button"
              className={baselineApproved ? 'btn btn-success-outline btn-sm' : 'btn btn-accent btn-sm'}
              onClick={onApproveBaseline}
            >
              {baselineApproved ? 'Baseline Approved' : 'Approve as Baseline'}
            </button>
          )}

          {onDownloadPdf && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onDownloadPdf}
            >
              Download PDF
            </button>
          )}

          <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
            Copy Brief
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleDownload('md')}
          >
            Download .md
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => handleDownload('txt')}
          >
            Download .txt
          </button>

          {confirmingReset ? (
            <>
              <button
                type="button"
                className="btn btn-danger-outline btn-sm"
                onClick={handleConfirmReset}
              >
                Confirm Reset
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setConfirmingReset(false)}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setConfirmingReset(true)}
              disabled={editedCount === 0}
            >
              Reset Edits
            </button>
          )}
        </div>
      </div>

      <div className="panel-body">
        <div className="brief-sections">
          {BRIEF_FIELDS.map((field) => {
            const meta = fieldMeta[field.key]; // undefined | 'user' | 'reply'
            const isModified = Boolean(meta);
            const currentText = briefValueToText(brief[field.key], field.isList);
            const originalText = briefValueToText(originalBrief[field.key], field.isList);
            const showingOriginal = Boolean(expandedOriginals[field.key]);

            return (
              <div
                key={field.key}
                className={`brief-field ${field.fullSpan ? 'full-span' : ''} ${
                  isModified ? 'is-edited' : ''
                }`}
              >
                <div className="brief-field-header">
                  <label htmlFor={`brief-${field.key}`} className="brief-field-label">
                    {field.label}
                    {meta === 'user' && <span className="edit-badge user">Edited</span>}
                    {meta === 'reply' && (
                      <span className="edit-badge reply">Updated from reply</span>
                    )}
                  </label>

                  {isModified && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{
                          border: 'none',
                          padding: 0,
                          fontSize: '12px',
                          color: 'var(--color-blue)',
                          cursor: 'pointer',
                        }}
                        onClick={() => toggleOriginal(field.key)}
                      >
                        {showingOriginal ? 'Hide original' : 'View original'}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{
                          border: 'none',
                          padding: 0,
                          fontSize: '12px',
                          color: 'var(--color-text-muted)',
                          cursor: 'pointer',
                        }}
                        onClick={() => onRevertField(field.key)}
                      >
                        Revert
                      </button>
                    </div>
                  )}
                </div>

                <textarea
                  id={`brief-${field.key}`}
                  className="brief-textarea"
                  value={currentText}
                  rows={field.isList ? 4 : 3}
                  onChange={(e) => {
                    const nextVal = textToBriefValue(e.target.value, field.isList);
                    onFieldChange(field.key, e.target.value, nextVal);
                  }}
                  aria-label={`${field.label}${field.isList ? ' (one item per line)' : ''}`}
                />

                {field.isList && (
                  <div
                    style={{
                      marginTop: '4px',
                      fontSize: '11.5px',
                      color: 'var(--color-text-muted)',
                    }}
                  >
                    One item per line. Leave blank to mark as “To be confirmed”.
                  </div>
                )}

                {isModified && showingOriginal && (
                  <div className="ai-original-box">
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: 'var(--color-text-muted)',
                        marginBottom: '4px',
                      }}
                    >
                      Original content
                    </div>
                    {originalText}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
