import { useMemo, useState } from 'react';
import { formatBriefAsMarkdown, triggerFileDownload } from '../utils/briefExport.js';
import { analyzeDeadline } from '../utils/deadlineAnalyzer.js';
import {
  buildExportChecklist,
  downloadBriefPdf,
  hasNonLatinScript,
  openPrintableBriefView,
} from '../utils/pdfExport.js';

export default function ExportPanel({
  analysis,
  brief,
  requirements,
  questions,
  manualDeadline,
  baselineScope,
  scopeResult,
  fieldMeta,
}) {
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const hasBrief = Boolean(analysis && brief);

  const deadlineInfo = useMemo(() => {
    if (!hasBrief) return null;
    return analyzeDeadline({
      originalRequest: analysis.originalRequest,
      requirements,
      brief,
      manualDeadline,
    });
  }, [hasBrief, analysis, requirements, brief, manualDeadline]);

  const checklist = useMemo(() => {
    if (!hasBrief) return [];
    return buildExportChecklist({
      brief,
      requirements,
      deadlineInfo,
      baselineScope,
      scopeResult,
    });
  }, [hasBrief, brief, requirements, deadlineInfo, baselineScope, scopeResult]);

  const usesNonLatin = useMemo(() => {
    if (!hasBrief) return false;
    const sampleText = [
      brief.projectOverview,
      analysis.summary,
      ...(requirements || []).map((r) => r.title),
      ...(questions || []).map((q) => q.question),
    ].join(' ');
    return hasNonLatinScript(sampleText);
  }, [hasBrief, brief, analysis, requirements, questions]);

  const handleDownloadPdf = () => {
    setErrorMsg('');
    try {
      const filename = downloadBriefPdf({
        analysis,
        brief,
        requirements,
        questions,
        manualDeadline,
        baselineScope,
        scopeResult,
      });
      setStatusMsg(`Downloaded ${filename}`);
      window.setTimeout(() => setStatusMsg(''), 3500);
    } catch (err) {
      setErrorMsg(err.message || 'Could not generate PDF.');
    }
  };

  const handlePrintPdf = () => {
    setErrorMsg('');
    try {
      openPrintableBriefView({
        analysis,
        brief,
        requirements,
        questions,
        manualDeadline,
        baselineScope,
        scopeResult,
      });
    } catch (err) {
      setErrorMsg(err.message || 'Could not open printable view.');
    }
  };

  const handleDownloadText = (format) => {
    if (!hasBrief) return;
    const md = formatBriefAsMarkdown(brief, { summary: analysis.summary, fieldMeta });
    const stamp = new Date().toISOString().slice(0, 10);
    if (format === 'txt') {
      const plain = md.replace(/^#+\s*/gm, '').replace(/\*\((.*?)\)\*/g, '($1)');
      triggerFileDownload(plain, `briefready-project-brief-${stamp}.txt`, 'text/plain;charset=utf-8');
    } else {
      triggerFileDownload(md, `briefready-project-brief-${stamp}.md`, 'text/markdown;charset=utf-8');
    }
  };

  return (
    <div className="stack-lg">
      <div className="workflow-guide-bar" role="note">
        <span className="guide-pill">Export</span>
        <span className="guide-text">
          Download a clean, shareable <strong>PDF project brief</strong> containing your overview,
          confirmed/unclear/missing requirements, questions, deadline status, scope check, and
          checklist.
        </span>
      </div>

      <section className="panel" aria-label="Export project brief">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Professional PDF Export</h2>
            <span className="panel-meta">
              Formatted A4 layout with page breaks, page numbers, and BRIEFREADY branding
            </span>
          </div>
          {statusMsg && <span className="toast-inline">{statusMsg}</span>}
        </div>

        <div className="panel-body">
          {!hasBrief ? (
            <div className="empty-state">
              Generate a project brief first to enable PDF export.
            </div>
          ) : (
            <>
              {usesNonLatin && (
                <div className="scope-warning-banner" role="note">
                  <strong>Unicode language detected:</strong> Your brief contains Tamil or Hindi
                  script. Use <strong>Print / Save as PDF (Unicode)</strong> below so all
                  characters display cleanly.
                </div>
              )}

              {errorMsg && (
                <div className="error-banner" role="alert">
                  <div>
                    <div className="error-banner-title">Export failed</div>
                    <p>{errorMsg}</p>
                  </div>
                </div>
              )}

              <div className="export-actions-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleDownloadPdf}
                  disabled={!hasBrief}
                >
                  Download PDF
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handlePrintPdf}
                  disabled={!hasBrief}
                >
                  Print / Save as PDF (Unicode)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleDownloadText('md')}
                  disabled={!hasBrief}
                >
                  Download .md
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleDownloadText('txt')}
                  disabled={!hasBrief}
                >
                  Download .txt
                </button>
              </div>

              <div className="checklist-section">
                <h3 className="panel-title" style={{ marginBottom: '10px' }}>
                  Included Final Project Checklist
                </h3>
                <div className="checklist-grid">
                  {checklist.map((item) => (
                    <div key={item.label} className="checklist-row">
                      <span className={`checklist-mark ${item.done ? 'done' : ''}`}>
                        {item.done ? '✓' : '○'}
                      </span>
                      <div>
                        <div style={{ fontSize: '13.5px', fontWeight: 500, color: 'var(--color-navy)' }}>
                          {item.label}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--color-text-muted)' }}>
                          {item.detail}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
