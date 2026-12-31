import { useState } from 'react';
import EditableBriefPanel from '../components/EditableBriefPanel.jsx';
import ErrorBanner from '../components/ErrorBanner.jsx';
import LoadingState from '../components/LoadingState.jsx';
import OriginalSourcePanel from '../components/OriginalSourcePanel.jsx';
import PrivacyBanner from '../components/PrivacyBanner.jsx';
import QuestionsPanel from '../components/QuestionsPanel.jsx';
import ReplyToUpdatePanel from '../components/ReplyToUpdatePanel.jsx';
import RequestInputPanel from '../components/RequestInputPanel.jsx';
import RequirementsList from '../components/RequirementsList.jsx';
import { analyzeReply, analyzeRequest } from '../services/api.js';
import { BRIEF_FIELDS, cloneBrief } from '../utils/briefExport.js';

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
      const result = await analyzeRequest(inputText);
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

      {!isAnalyzing && analysis && brief && (
        <>
          <section className="summary-bar" aria-label="Analysis summary">
            <div className="summary-text-block">
              <div className="summary-label">Analysis Summary</div>
              <p className="summary-text">{analysis.summary}</p>
              <span className="summary-lang">
                Detected language: {analysis.detectedLanguage}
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
              Requirements
              <span className="tab-count">{requirements.length}</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'questions' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('questions')}
            >
              Questions
              <span className="tab-count">{analysis.clarificationQuestions.length}</span>
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'brief' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('brief')}
            >
              Project Brief
            </button>
            <button
              type="button"
              className={`tab-btn ${activeTab === 'reply' ? 'is-active' : ''}`}
              onClick={() => setActiveTab('reply')}
            >
              Reply-to-Update
              {pendingChangesCount > 0 && (
                <span className="tab-count">{pendingChangesCount}</span>
              )}
            </button>
          </nav>

          {activeTab === 'requirements' && (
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
          )}

          {activeTab === 'questions' && (
            <QuestionsPanel
              questions={analysis.clarificationQuestions}
              onJumpToRequirement={handleJumpToRequirement}
            />
          )}

          {activeTab === 'brief' && (
            <EditableBriefPanel
              brief={brief}
              originalBrief={originalBrief}
              fieldMeta={fieldMeta}
              summary={analysis.summary}
              onFieldChange={handleBriefFieldChange}
              onRevertField={handleRevertField}
              onResetAll={handleResetAllBriefEdits}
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
        </>
      )}
    </div>
  );
}
