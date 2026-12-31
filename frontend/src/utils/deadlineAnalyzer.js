const MONTH_NAMES =
  '(?:January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)';

const EXACT_DATE_PATTERNS = [
  // e.g. 20 January 2027 or 20th Jan 2027
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+${MONTH_NAMES}(?:\\s*,?\\s*\\d{4})?\\b`, 'gi'),
  // e.g. January 15, 2027 or Jan 15
  new RegExp(`\\b${MONTH_NAMES}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:\\s*,?\\s*\\d{4})?\\b`, 'gi'),
  // ISO date: 2027-01-20
  /\b\d{4}-\d{2}-\d{2}\b/g,
  // Numeric date: 20/01/2027 or 01-20-2027
  /\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g,
];

const VAGUE_DEADLINE_PATTERNS = [
  { regex: /\basap\b/i, label: 'ASAP' },
  { regex: /\bas\s+soon\s+as\s+possible\b/i, label: 'as soon as possible' },
  { regex: /\bas\s+early\s+as\s+possible\b/i, label: 'as early as possible' },
  { regex: /\burgent(?:ly)?\b/i, label: 'urgent' },
  { regex: /\bvery\s+soon\b/i, label: 'very soon' },
  { regex: /\bnext\s+week\s+kulla\b/i, label: 'next week kulla' },
  { regex: /\bnext\s+week\b/i, label: 'next week' },
  { regex: /\bthis\s+week\b/i, label: 'this week' },
  { regex: /\bnext\s+friday\b/i, label: 'next Friday' },
  { regex: /\bnext\s+month\b/i, label: 'next month' },
  { regex: /\bimmediately\b/i, label: 'immediately' },
  { regex: /\bright\s+away\b/i, label: 'right away' },
  { regex: /\bquickly\b/i, label: 'quickly' },
  { regex: /\bsoon\b/i, label: 'soon' },
  { regex: /\bin\s+a\s+hurry\b/i, label: 'in a hurry' },
  { regex: /\bdeadline\s+soon\b/i, label: 'deadline soon' },
];

function extractExactDates(text) {
  const found = [];
  const seen = new Set();

  for (const pattern of EXACT_DATE_PATTERNS) {
    pattern.lastIndex = 0;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const val = match[0].trim();
      const key = val.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        found.push(val);
      }
    }
  }
  return found;
}

function extractVagueTerms(text) {
  const found = [];
  for (const entry of VAGUE_DEADLINE_PATTERNS) {
    const match = text.match(entry.regex);
    if (match) {
      found.push(match[0]);
    }
  }
  return found;
}

function buildMilestones(brief = {}, requirements = []) {
  const hasRealContent = (val) => {
    if (typeof val === 'string') {
      const norm = val.trim().toLowerCase();
      return Boolean(norm) && norm !== 'to be confirmed';
    }
    if (Array.isArray(val)) {
      return val.some((item) => item && item.trim().toLowerCase() !== 'to be confirmed');
    }
    return false;
  };

  const hasEnoughInfo =
    hasRealContent(brief.projectOverview) ||
    hasRealContent(brief.deliverables) ||
    hasRealContent(brief.features);

  if (!hasEnoughInfo) {
    return [];
  }

  const featureText = [
    ...(Array.isArray(brief.features) ? brief.features : []),
    ...(Array.isArray(brief.deliverables) ? brief.deliverables : []),
    ...requirements.map((r) => r.title || ''),
  ]
    .join(' ')
    .toLowerCase();

  const milestones = [
    {
      step: 'Milestone 1',
      title: 'Requirements & Content Confirmation',
      detail: 'Finalize unclear requirements, brand assets, copy, and confirmed delivery date.',
    },
    {
      step: 'Milestone 2',
      title: 'Design & Layout Approval',
      detail: 'Review page structure and visual direction before development begins.',
    },
    {
      step: 'Milestone 3',
      title: 'Core Build & Feature Development',
      detail:
        featureText.includes('payment') || featureText.includes('login')
          ? 'Implement core pages, forms, authentication, and payment/API integrations.'
          : 'Build approved pages, layout, and required interactive features.',
    },
    {
      step: 'Milestone 4',
      title: 'Testing & Client Review',
      detail: 'Check responsiveness, forms/flows, content accuracy, and incorporate agreed fixes.',
    },
    {
      step: 'Milestone 5',
      title: 'Launch & Handover',
      detail: 'Deploy to the target domain/hosting and hand over final access details.',
    },
  ];

  return milestones;
}

function detectConflicts(status, text, requirements = [], brief = {}) {
  const conflicts = [];
  const lowerAll = [
    text,
    ...(Array.isArray(brief.features) ? brief.features : []),
    ...requirements.map((r) => `${r.title} ${r.explanation}`),
  ]
    .join(' ')
    .toLowerCase();

  const complexMatches = [];
  if (/\b(payment|checkout|razorpay|stripe|upi)\b/i.test(lowerAll)) {
    complexMatches.push('payment integration');
  }
  if (/\b(login|auth|account|register|sign\s*up)\b/i.test(lowerAll)) {
    complexMatches.push('user authentication');
  }
  if (/\b(e-?commerce|online\s+order|cart|inventory)\b/i.test(lowerAll)) {
    complexMatches.push('e-commerce / ordering');
  }
  if (/\b(multi-?language|tamil|hindi|translation)\b/i.test(lowerAll)) {
    complexMatches.push('multilingual support');
  }

  if (status === 'UNCLEAR' && complexMatches.length > 0) {
    conflicts.push(
      `Vague urgent wording conflicts with complex scope (${complexMatches.join(
        ', '
      )}). Confirm an exact realistic launch date before committing.`
    );
  }

  const missingContent = requirements.some(
    (r) => r.category === 'content' && (r.status === 'MISSING' || r.status === 'UNCLEAR')
  );
  if ((status === 'UNCLEAR' || status === 'EXACT') && missingContent) {
    conflicts.push(
      'Content provider or asset delivery schedule is still unconfirmed. Delays in text, logo, or images can put the launch date at risk.'
    );
  }

  const hasUnclearReq = requirements.some(
    (r) => r.status === 'UNCLEAR' && r.category !== 'deadline'
  );
  if (status === 'UNCLEAR' && hasUnclearReq) {
    conflicts.push(
      'Multiple non-deadline requirements are still unclear, which may shift the achievable delivery date once clarified.'
    );
  }

  return conflicts;
}

/**
 * Deterministic Smart Deadline Assistant.
 * Never invents deadlines or arbitrary development day estimates.
 */
export function analyzeDeadline({
  originalRequest = '',
  requirements = [],
  brief = {},
  manualDeadline = '',
}) {
  const sourceText = String(originalRequest || '');
  const exactDates = extractExactDates(sourceText);
  const vagueTerms = extractVagueTerms(sourceText);

  const deadlineReq = requirements.find((r) => r.category === 'deadline');
  const briefDeadlineText =
    typeof brief.deadline === 'string' && brief.deadline.trim() ? brief.deadline.trim() : '';

  let status = 'MISSING';
  let statusLabel = 'Missing';
  let detectedExpression = null;
  let exactDateText = null;
  let reason = 'No deadline or target delivery date was mentioned in the client request.';
  let suggestedQuestion =
    'What is the exact date you need this project to be completed and published?';

  if (manualDeadline && manualDeadline.trim()) {
    status = 'EXACT';
    statusLabel = 'Confirmed (Manual)';
    exactDateText = manualDeadline.trim();
    detectedExpression = exactDateText;
    reason = 'You manually entered and confirmed this delivery date.';
    suggestedQuestion = null;
  } else if (deadlineReq?.contradiction || exactDates.length > 1) {
    status = 'CONTRADICTORY';
    statusLabel = 'Contradictory';
    detectedExpression = exactDates.length > 1 ? exactDates.join(' vs ') : deadlineReq.sourceQuote;
    reason =
      exactDates.length > 1
        ? `Multiple dates were mentioned (${exactDates.join(', ')}), creating a potential deadline conflict.`
        : deadlineReq.explanation || 'Conflicting deadline statements were detected.';
    suggestedQuestion =
      'Multiple delivery dates were mentioned. Which single exact date should we treat as the confirmed launch deadline?';
  } else if (exactDates.length === 1) {
    status = 'EXACT';
    statusLabel = 'Exact Date';
    exactDateText = exactDates[0];
    detectedExpression = exactDates[0];
    reason = `The client specified an exact target date (${exactDates[0]}).`;
    suggestedQuestion =
      vagueTerms.length > 0
        ? `You mentioned "${vagueTerms[0]}" along with ${exactDates[0]}. Please confirm whether ${exactDates[0]} is the final target launch date.`
        : null;
  } else if (vagueTerms.length > 0) {
    status = 'UNCLEAR';
    statusLabel = 'Unclear';
    detectedExpression = vagueTerms.join(', ');
    reason = `No exact delivery date is provided (client used vague timing: "${detectedExpression}").`;
    suggestedQuestion =
      'What is the exact date you need the website to be completed and published?';
  } else if (
    briefDeadlineText &&
    briefDeadlineText.toLowerCase() !== 'to be confirmed' &&
    extractExactDates(briefDeadlineText).length > 0
  ) {
    const briefExact = extractExactDates(briefDeadlineText)[0];
    status = 'EXACT';
    statusLabel = 'Exact Date';
    exactDateText = briefExact;
    detectedExpression = briefExact;
    reason = `Exact delivery date recorded in the project brief (${briefExact}).`;
    suggestedQuestion = null;
  }

  return {
    status,
    statusLabel,
    detectedExpression,
    exactDateText,
    reason,
    suggestedQuestion,
    conflicts: detectConflicts(status, sourceText, requirements, brief),
    milestones: buildMilestones(brief, requirements),
  };
}
