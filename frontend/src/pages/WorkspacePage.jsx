import { useState } from 'react';
import CompareChangesPanel from '../components/CompareChangesPanel.jsx';
import DeadlineAssistantPanel from '../components/DeadlineAssistantPanel.jsx';
import EditableBriefPanel from '../components/EditableBriefPanel.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import ExportPanel from '../components/ExportPanel.jsx';
import LoadingState from '../components/LoadingState.jsx';
import OriginalSourcePanel from '../components/OriginalSourcePanel.jsx';
import PrivacyBanner from '../components/PrivacyBanner.jsx';
import QuestionsPanel from '../components/QuestionsPanel.jsx';
import ReplyToUpdatePanel from '../components/ReplyToUpdatePanel.jsx';
import RequestInputPanel from '../components/RequestInputPanel.jsx';
import RequirementsList from '../components/RequirementsList.jsx';
import ScopeCreepPanel from '../components/ScopeCreepPanel.jsx';
import { analyzeReply, analyzeRequest, analyzeScopeCreep } from '../services/api.js';
import { BRIEF_FIELDS, cloneBrief } from '../utils/briefExport.js';
import { downloadBriefPdf } from '../utils/pdfExport.js';

function isListField(sectionKey) {
  return Boolean(BRIEF_FIELDS.find((f) => f.key === sectionKey)?.isList);
}

function applyChangeToBrief(currentBrief, change) {
  const nextBrief = cloneBrief(currentBrief);
  const key = change.briefSection;
  if (!Object.prototype.hasOwnProperty.call(nextBrief, key)) {
    return nextBrief;
  }

  const proposedText = String(change.proposedValue || '').trim();
  if (!proposedText) return nextBrief;

  if (isListField(key)) {
    const existing = Array.isArray(nextBrief[key]) ? [...nextBrief[key]] : [];
    const cleaned = existing.filter(
      (item) => item && item.toLowerCase() !== 'to be confirmed'
    );

    if (change.changeType === 'change' || change.changeType === 'contradiction') {
      const prevLower = String(change.previousValue || '').trim().toLowerCase();
      const idx = cleaned.findIndex(
        (item) =>
          prevLower &&
          (item.toLowerCase() === prevLower ||
            item.toLowerCase().includes(prevLower) ||
            prevLower.includes(item.toLowerCase()))
      );
      if (idx !== -1) {
        cleaned[idx] = proposedText;
      } else {
        cleaned.push(proposedText);
      }
    } else if (!cleaned.some((item) => item.toLowerCase() === proposedText.toLowerCase())) {
      cleaned.push(proposedText);
    }

    nextBrief[key] = cleaned.length > 0 ? cleaned : ['To be confirmed'];
  } else {
    nextBrief[key] = proposedText;
  }

  return nextBrief;
}

export default function WorkspacePage({ maxInputLength }) {
  const [inputText, setInputText] = useState('');
  const [validationError, setValidationError] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState(null);

  const [analysis, setAnalysis] = useState(null);
  const [requirements, setRequirements] = useState([]);
  const [selectedReqId, setSelectedReqId] = useState(null);
  const [activeTab, setActiveTab] = useState('requirements');

  // Editable project brief state (separate from original AI snapshot)
  const [originalBrief, setOriginalBrief] = useState(null);
  const [brief, setBrief] = useState(null);
  const [fieldMeta, setFieldMeta] = useState({}); // key -> 'user' | 'reply'

  // Reply-to-Update state
  const [replyText, setReplyText] = useState('');
  const [isAnalyzingReply, setIsAnalyzingReply] = useState(false);
  const [replyError, setReplyError] = useState(null);
  const [replyAnalysis, setReplyAnalysis] = useState(null);
  const [changeDecisions, setChangeDecisions] = useState({});
  const [changeSnapshots, setChangeSnapshots] = useState({});
  const [replyHistory, setReplyHistory] = useState([]);

  // Feature 1: Scope Creep Detector state
  const [baselineScope, setBaselineScope] = useState(null);
  const [scopeRequestText, setScopeRequestText] = useState('');
  const [isCheckingScope, setIsCheckingScope] = useState(false);
  const [scopeError, setScopeError] = useState(null);
  const [scopeResult, setScopeResult] = useState(null);

  // Feature 2: Before & After Comparison state
  const [compareRequestText, setCompareRequestText] = useState('');
  const [isComparing, setIsComparing] = useState(false);
  const [compareError, setCompareError] = useState(null);
  const [pendingComparison, setPendingComparison] = useState(null);
  const [versionHistory, setVersionHistory] = useState([]);

  // Feature 3: Smart Deadline Assistant state
  const [manualDeadline, setManualDeadline] = useState('');

  // Feature 6: Multilingual Support state
  const [outputLanguage, setOutputLanguage] = useState('English');
  const [customLanguage, setCustomLanguage] = useState('');

  const resolvedOutputLanguage =
    outputLanguage === '__custom__'
      ? customLanguage.trim() || 'English'
      : outputLanguage;

  const selectedRequirement =
    requirements.find((r) => r.id === selectedReqId) || null;

  const handleAnalyze = async () => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      setValidationError('Please paste a client request message before analysing.');
      return;
    }
    if (trimmed.length < 3) {
      setValidationError('Please enter at least 3 characters so the request can be analysed.');
      return;
    }
    if (inputText.length > maxInputLength) {
      setValidationError(
        `Your message exceeds the ${maxInputLength.toLocaleString()} character limit.`
      );
      return;
    }

    setValidationError('');
    setAnalysisError(null);
    setIsAnalyzing(true);

    try {
      const result = await analyzeRequest(inputText, resolvedOutputLanguage);
      const initialBrief = cloneBrief(result.projectBrief);

      setAnalysis(result);
      setRequirements(result.requirements || []);
      setOriginalBrief(initialBrief);
      setBrief(cloneBrief(initialBrief));
      setFieldMeta({});
      setSelectedReqId(null);
      setActiveTab('requirements');

      // Reset reply workflow for the new analysis
      setReplyText('');
      setReplyError(null);
      setReplyAnalysis(null);
      setChangeDecisions({});
      setChangeSnapshots({});
      setReplyHistory([]);

      // Reset scope baseline when analysing a brand new request
      setBaselineScope(null);
      setScopeRequestText('');
      setScopeError(null);
      setScopeResult(null);

      // Reset before/after comparison state for new request
      setCompareRequestText('');
      setCompareError(null);
      setPendingComparison(null);
      setVersionHistory([]);
      setManualDeadline('');

      // Auto-select first verified quote for immediate visual clarity
      const firstVerified = (result.requirements || []).find((r) => r.quoteVerified);
      if (firstVerified) {
        setSelectedReqId(firstVerified.id);
      }
    } catch (err) {
      // Preserve the user's original message and show a clear retryable error
      setAnalysisError({
        message: err.message || 'Could not analyse the request. Please try again.',
        retryable: err.retryable !== false,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleClear = () => {
    setInputText('');
    setValidationError('');
    setAnalysisError(null);
    setAnalysis(null);
    setRequirements([]);
    setSelectedReqId(null);
    setOriginalBrief(null);
    setBrief(null);
    setFieldMeta({});
    setReplyText('');
    setReplyError(null);
    setReplyAnalysis(null);
    setChangeDecisions({});
    setChangeSnapshots({});
    setReplyHistory([]);
    setBaselineScope(null);
    setScopeRequestText('');
    setScopeError(null);
    setScopeResult(null);
    setCompareRequestText('');
    setCompareError(null);
    setPendingComparison(null);
    setVersionHistory([]);
    setManualDeadline('');
  };

  const handleLoadSample = (sampleText) => {
    setInputText(sampleText);
    setValidationError('');
    setAnalysisError(null);
  };

  const handleBriefFieldChange = (key, _rawText, parsedValue) => {
    setBrief((prev) => ({ ...prev, [key]: parsedValue }));
    setFieldMeta((prev) => {
      const origVal = originalBrief?.[key];
      const matchesOriginal = JSON.stringify(parsedValue) === JSON.stringify(origVal);
      if (matchesOriginal) {
        const next = { ...prev };
        delete next[key];
        return next;
      }
      return { ...prev, [key]: 'user' };
    });
  };

  const handleRevertField = (key) => {
    if (!originalBrief) return;
    const restored = Array.isArray(originalBrief[key])
      ? [...originalBrief[key]]
      : originalBrief[key];
    setBrief((prev) => ({ ...prev, [key]: restored }));
    setFieldMeta((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleResetAllBriefEdits = () => {
    if (!originalBrief) return;
    setBrief(cloneBrief(originalBrief));
    setFieldMeta({});
  };

  const handleJumpToRequirement = (reqId) => {
    setSelectedReqId(reqId);
    setActiveTab('requirements');
  };

  const handleAnalyzeReply = async () => {
    if (!analysis || !brief) return;

    setReplyError(null);
    setIsAnalyzingReply(true);

    try {
      const result = await analyzeReply({
        originalRequest: analysis.originalRequest,
        currentBrief: brief,
        currentRequirements: requirements,
        clientReply: replyText,
      });

      // Record summary of the previous reply review before loading the new one
      if (replyAnalysis) {
        const prevValues = Object.values(changeDecisions);
        setReplyHistory((prev) => [
          ...prev,
          {
            id: `reply-${prev.length + 1}-${Date.now()}`,
            summary: replyAnalysis.replySummary,
            acceptedCount: prevValues.filter((v) => v === 'accepted').length,
            rejectedCount: prevValues.filter((v) => v === 'rejected').length,
          },
        ]);
      }

      setReplyAnalysis(result);
      setChangeDecisions({});
      setChangeSnapshots({});
    } catch (err) {
      setReplyError({
        message: err.message || 'Could not compare the client reply. Please try again.',
        retryable: err.retryable !== false,
      });
    } finally {
      setIsAnalyzingReply(false);
    }
  };

  const handleDecideChange = (change, decision) => {
    const prevDecision = changeDecisions[change.id] || 'pending';
    const sectionKey = change.briefSection;

    if (decision === 'accepted' && prevDecision !== 'accepted') {
      // Save exact snapshot so Undo cleanly restores prior value & status
      setChangeSnapshots((prev) => ({
        ...prev,
        [change.id]: {
          sectionKey,
          prevBriefValue: Array.isArray(brief[sectionKey])
            ? [...brief[sectionKey]]
            : brief[sectionKey],
          prevFieldMeta: fieldMeta[sectionKey],
          prevRequirement: change.relatedRequirementId
            ? requirements.find((r) => r.id === change.relatedRequirementId) || null
            : null,
        },
      }));

      setBrief((prev) => applyChangeToBrief(prev, change));
      setFieldMeta((prev) => ({ ...prev, [sectionKey]: 'reply' }));

      if (change.relatedRequirementId) {
        setRequirements((prev) =>
          prev.map((req) =>
            req.id === change.relatedRequirementId
              ? {
                  ...req,
                  status: change.newStatus || req.status,
                  explanation: `${req.explanation} (Updated via client reply: ${change.proposedValue})`,
                }
              : req
          )
        );
      }
    } else if (prevDecision === 'accepted' && decision !== 'accepted') {
      const snapshot = changeSnapshots[change.id];
      if (snapshot) {
        setBrief((prev) => ({
          ...prev,
          [snapshot.sectionKey]: snapshot.prevBriefValue,
        }));
        setFieldMeta((prev) => {
          const next = { ...prev };
          if (snapshot.prevFieldMeta) {
            next[snapshot.sectionKey] = snapshot.prevFieldMeta;
          } else {
            delete next[snapshot.sectionKey];
          }
          return next;
        });
        if (snapshot.prevRequirement) {
          setRequirements((prev) =>
            prev.map((req) =>
              req.id === snapshot.prevRequirement.id ? snapshot.prevRequirement : req
            )
          );
        }
      }
    }

    setChangeDecisions((prev) => ({ ...prev, [change.id]: decision }));
  };

  const handleApproveBaseline = () => {
    if (!brief) return;
    setBaselineScope({
      approvedAt: new Date().toISOString(),
      brief: cloneBrief(brief),
      requirements: requirements.map((r) => ({ ...r })),
    });
    setScopeError(null);
  };

  const handleAnalyzeScope = async () => {
    if (!baselineScope) return;
    setScopeError(null);
    setIsCheckingScope(true);

    try {
      const result = await analyzeScopeCreep({
        baselineBrief: baselineScope.brief,
        baselineRequirements: baselineScope.requirements,
        newRequest: scopeRequestText,
      });
      setScopeResult(result);
    } catch (err) {
      setScopeError({
        message: err.message || 'Could not analyse scope changes. Please try again.',
        retryable: err.retryable !== false,
      });
    } finally {
      setIsCheckingScope(false);
    }
  };

  const handleGenerateComparison = async () => {
    if (!analysis || !brief) return;
    setCompareError(null);
    setIsComparing(true);

    try {
      const updatedAnalysis = await analyzeRequest(compareRequestText, resolvedOutputLanguage);
      setPendingComparison({
        createdAt: new Date().toISOString(),
        analysis: updatedAnalysis,
      });
    } catch (err) {
      setCompareError({
        message: err.message || 'Could not generate updated brief for comparison. Please retry.',
        retryable: err.retryable !== false,
      });
    } finally {
      setIsComparing(false);
    }
  };

  const handleAcceptComparison = () => {
    if (!pendingComparison || !analysis || !brief) return;

    // Save current version before applying the accepted brief
    const snapshot = {
      id: `v-${versionHistory.length + 1}-${Date.now()}`,
      label: `Version ${versionHistory.length + 1}${baselineScope ? ' (Before update)' : ''}`,
      savedAt: new Date().toISOString(),
      analysis,
      requirements: requirements.map((r) => ({ ...r })),
      brief: cloneBrief(brief),
      originalBrief: cloneBrief(originalBrief),
      fieldMeta: { ...fieldMeta },
    };
    setVersionHistory((prev) => [...prev, snapshot]);

    const nextAnalysis = pendingComparison.analysis;
    const nextBrief = cloneBrief(nextAnalysis.projectBrief);

    setAnalysis(nextAnalysis);
    setRequirements(nextAnalysis.requirements || []);
    setOriginalBrief(nextBrief);
    setBrief(cloneBrief(nextBrief));
    setFieldMeta({});
    setSelectedReqId(null);
    setPendingComparison(null);
    setCompareRequestText('');
    setActiveTab('brief');
  };

  const handleRestoreVersion = (versionId) => {
    const target = versionHistory.find((v) => v.id === versionId);
    if (!target) return;

    // Keep current brief restorable too when jumping back
    setVersionHistory((prev) => [
      ...prev.filter((v) => v.id !== versionId),
      {
        id: `v-undo-${Date.now()}`,
        label: 'Previous active version',
        savedAt: new Date().toISOString(),
        analysis,
        requirements: requirements.map((r) => ({ ...r })),
        brief: cloneBrief(brief),
        originalBrief: cloneBrief(originalBrief),
        fieldMeta: { ...fieldMeta },
      },
    ]);

    setAnalysis(target.analysis);
    setRequirements(target.requirements);
    setOriginalBrief(cloneBrief(target.originalBrief));
    setBrief(cloneBrief(target.brief));
    setFieldMeta({ ...target.fieldMeta });
    setSelectedReqId(null);
    setPendingComparison(null);
  };

  const handleSaveManualDeadline = (formattedDate) => {
    setManualDeadline(formattedDate);
    if (!brief) return;
    if (formattedDate) {
      setBrief((prev) => ({ ...prev, deadline: formattedDate }));
      setFieldMeta((prev) => ({ ...prev, deadline: 'user' }));
    } else if (originalBrief) {
      setBrief((prev) => ({ ...prev, deadline: originalBrief.deadline }));
      setFieldMeta((prev) => {
        const next = { ...prev };
        delete next.deadline;
        return next;
      });
    }
  };

  const counts = {
    confirmed: requirements.filter((r) => r.status === 'CONFIRMED').length,
    unclear: requirements.filter((r) => r.status === 'UNCLEAR').length,
    missing: requirements.filter((r) => r.status === 'MISSING').length,
  };

  const pendingChangesCount = replyAnalysis
    ? replyAnalysis.proposedChanges.filter(
        (c) => (changeDecisions[c.id] || 'pending') === 'pending'
      ).length
    : 0;

  return (
    <div className="container workspace-page">
      <div className="workspace-top">
        <div>
          <h1 className="workspace-title">Request Analysis Workspace</h1>
          <p className="workspace-subtitle">
            Paste a client message to extract verified requirements, ranked questions, and an
            editable brief.
          </p>
        </div>
      </div>

      <PrivacyBanner />

      <RequestInputPanel
        value={inputText}
        onChange={(next) => {
          setInputText(next);
          if (validationError) setValidationError('');
        }}
        onAnalyze={handleAnalyze}
        onClear={handleClear}
        onLoadSample={handleLoadSample}
        outputLanguage={outputLanguage}
        customLanguage={customLanguage}
        onOutputLanguageChange={setOutputLanguage}
        onCustomLanguageChange={setCustomLanguage}
        isLoading={isAnalyzing}
        validationError={validationError}
        maxLength={maxInputLength}
      />

      <div style={{ marginTop: '16px' }}>
        <ErrorBanner
          error={analysisError}
          onRetry={handleAnalyze}
          onDismiss={() => setAnalysisError(null)}
          retryLabel="Retry analysis"
        />
      </div>

      {isAnalyzing && <LoadingState />}

      {!isAnalyzing && !analysis && !analysisError && (
        <section className="workspace-preview-strip" aria-label="What BRIEFREADY generates">
          <div className="preview-col">
            <span className="step-number">01</span>
            <h3>Verified Requirements</h3>
            <p>Splits every statement into Confirmed, Unclear, or Missing with exact source highlighting.</p>
          </div>
          <div className="preview-col">
            <span className="step-number">02</span>
            <h3>Impact-Ranked Questions</h3>
            <p>Puts the highest-impact scope, cost, and deadline questions at the top to send your client.</p>
          </div>
          <div className="preview-col">
            <span className="step-number">03</span>
            <h3>Brief, Replies &amp; Scope Guard</h3>
            <p>Edit and export the brief, apply client replies safely, and detect extra scope creep later.</p>
          </div>
        </section>
      )}

      {!isAnalyzing && analysis && brief && (
        <>
          <section className="summary-bar" aria-label="Analysis summary">
            <div className="summary-text-block">
              <div className="summary-label">Analysis Summary</div>
              <p className="summary-text">{analysis.summary}</p>
              <span className="summary-lang">
                Detected: {analysis.detectedLanguage} · Brief language: {analysis.outputLanguage || 'English'}
              </span>
            </div>
            <div className="summary-counts">
              <span className="count-chip confirmed">{counts.confirmed} Confirmed</span>
              <span className="count-chip unclear">{counts.unclear} Unclear</span>
              <span className="count-chip missing">{counts.missing} Missing</span>
            </div>
          </section>

          <nav className="tabs-bar" aria-label="Analysis views">
            <button
              type="button"
              className={`tab-btn ${activeTab === 'requirements' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('requirements')}
            >
              <span className="tab-main">
                Requirements
                <span className="tab-count">{requirements.length}</span>
              </span>
              <span className="tab-sub">Verify quotes</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'questions' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('questions')}
            >
              <span className="tab-main">
                Questions
                <span className="tab-count">{analysis.clarificationQuestions.length}</span>
              </span>
              <span className="tab-sub">Send to client</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'brief' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('brief')}
            >
              <span className="tab-main">
                Project Brief
                {baselineScope && <span className="tab-dot-ok" title="Baseline approved" />}
              </span>
              <span className="tab-sub">Edit &amp; lock plan</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'scope' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('scope')}
            >
              <span className="tab-main">
                Scope Analysis
                {scopeResult && scopeResult.counts.newScope + scopeResult.counts.modifiedScope > 0 && (
                  <span className="tab-count">
                    {scopeResult.counts.newScope + scopeResult.counts.modifiedScope}
                  </span>
                )}
              </span>
              <span className="tab-sub">Catch extra work</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'compare' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('compare')}
            >
              <span className="tab-main">
                Compare Changes
                {pendingComparison && <span className="tab-dot-ok" title="Comparison ready" />}
              </span>
              <span className="tab-sub">Before &amp; after</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'deadline' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('deadline')}
            >
              <span className="tab-main">
                Deadline
                {manualDeadline && <span className="tab-dot-ok" title="Deadline confirmed" />}
              </span>
              <span className="tab-sub">Dates &amp; risks</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'reply' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('reply')}
            >
              <span className="tab-main">
                Reply-to-Update
                {pendingChangesCount > 0 && (
                  <span className="tab-count">{pendingChangesCount}</span>
                )}
              </span>
              <span className="tab-sub">Apply answers</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'export' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('export')}
            >
              <span className="tab-main">Export</span>
              <span className="tab-sub">PDF &amp; files</span>
            </button>
          </nav>

          {activeTab === 'requirements' && (
            <>
              <div className="split-grid">
                <OriginalSourcePanel
                  originalRequest={analysis.originalRequest}
                  selectedRequirement={selectedRequirement}
                  onClearSelection={() => setSelectedReqId(null)}
                />
                <RequirementsList
                  requirements={requirements}
                  selectedId={selectedReqId}
                  onSelectRequirement={(req) =>
                    setSelectedReqId((prev) => (prev === req.id ? null : req.id))
                  }
                />
              </div>
              <div className="next-step-bar">
                <span className="panel-meta">Done reviewing extracted requirements?</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('questions')}
                >
                  Next: Clarification Questions →
                </button>
              </div>
            </>
          )}

          {activeTab === 'questions' && (
            <>
              <QuestionsPanel
                questions={analysis.clarificationQuestions}
                onJumpToRequirement={handleJumpToRequirement}
              />
              <div className="next-step-bar">
                <span className="panel-meta">Ready to refine or approve the project plan?</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setActiveTab('brief')}
                >
                  Next: Project Brief →
                </button>
              </div>
            </>
          )}

          {activeTab === 'brief' && (
            <>
              <EditableBriefPanel
                brief={brief}
                originalBrief={originalBrief}
                fieldMeta={fieldMeta}
                summary={analysis.summary}
                baselineApproved={Boolean(baselineScope)}
                onApproveBaseline={handleApproveBaseline}
                onDownloadPdf={() =>
                  downloadBriefPdf({
                    analysis,
                    brief,
                    requirements,
                    questions: analysis.clarificationQuestions,
                    manualDeadline,
                    baselineScope,
                    scopeResult,
                  })
                }
                onFieldChange={handleBriefFieldChange}
                onRevertField={handleRevertField}
                onResetAll={handleResetAllBriefEdits}
              />
              <div className="next-step-bar">
                <span className="panel-meta">What would you like to do next?</span>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveTab('reply')}
                  >
                    Client answered questions? Reply-to-Update →
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setActiveTab('scope')}
                  >
                    New extra request? Scope Analysis →
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'scope' && (
            <ScopeCreepPanel
              hasBrief={Boolean(brief)}
              baselineScope={baselineScope}
              onApproveBaseline={handleApproveBaseline}
              newRequestText={scopeRequestText}
              onNewRequestChange={setScopeRequestText}
              onAnalyzeScope={handleAnalyzeScope}
              isLoading={isCheckingScope}
              error={scopeError}
              onDismissError={() => setScopeError(null)}
              scopeResult={scopeResult}
              maxLength={maxInputLength}
            />
          )}

          {activeTab === 'compare' && (
            <CompareChangesPanel
              currentBrief={brief}
              currentRequest={analysis.originalRequest}
              updatedRequestText={compareRequestText}
              onUpdatedRequestChange={setCompareRequestText}
              onGenerateComparison={handleGenerateComparison}
              isLoading={isComparing}
              error={compareError}
              onDismissError={() => setCompareError(null)}
              pendingComparison={pendingComparison}
              onAcceptChanges={handleAcceptComparison}
              onDiscardComparison={() => setPendingComparison(null)}
              versionHistory={versionHistory}
              onRestoreVersion={handleRestoreVersion}
              maxLength={maxInputLength}
            />
          )}

          {activeTab === 'deadline' && (
            <DeadlineAssistantPanel
              originalRequest={analysis.originalRequest}
              requirements={requirements}
              brief={brief}
              manualDeadline={manualDeadline}
              onSaveManualDeadline={handleSaveManualDeadline}
            />
          )}

          {activeTab === 'reply' && (
            <ReplyToUpdatePanel
              originalRequest={analysis.originalRequest}
              replyText={replyText}
              onReplyTextChange={setReplyText}
              onAnalyzeReply={handleAnalyzeReply}
              isLoading={isAnalyzingReply}
              error={replyError}
              onDismissError={() => setReplyError(null)}
              replyAnalysis={replyAnalysis}
              changeDecisions={changeDecisions}
              onDecideChange={handleDecideChange}
              replyHistory={replyHistory}
              maxLength={maxInputLength}
            />
          )}

          {activeTab === 'export' && (
            <ExportPanel
              analysis={analysis}
              brief={brief}
              requirements={requirements}
              questions={analysis.clarificationQuestions}
              manualDeadline={manualDeadline}
              baselineScope={baselineScope}
              scopeResult={scopeResult}
              fieldMeta={fieldMeta}
            />
          )}
        </>
      )}
    </div>
  );
}
