import { AppError } from '../middleware/security.js';

export const ALLOWED_CATEGORIES = new Set([
  'project_type',
  'deliverables',
  'features',
  'design',
  'constraints',
  'deadline',
  'responsibilities',
  'content',
  'missing_info',
]);

export const ALLOWED_STATUSES = new Set(['CONFIRMED', 'UNCLEAR', 'MISSING']);
export const ALLOWED_PRIORITIES = new Set(['High', 'Medium', 'Low']);
export const ALLOWED_IMPACT_AREAS = new Set(['Scope', 'Cost', 'Deadline']);
export const ALLOWED_CHANGE_TYPES = new Set([
  'new_confirmation',
  'change',
  'contradiction',
  'still_unclear',
]);
export const ALLOWED_SCOPE_LABELS = new Set([
  'WITHIN_SCOPE',
  'NEW_SCOPE',
  'MODIFIED_SCOPE',
  'NEEDS_CLARIFICATION',
]);

export const BRIEF_SECTION_LABELS = {
  projectOverview: 'Project Overview',
  projectObjectives: 'Project Objectives',
  deliverables: 'Deliverables',
  features: 'Features',
  designExpectations: 'Design Expectations',
  technicalConstraints: 'Technical Constraints',
  deadline: 'Deadline',
  responsibilities: 'Responsibilities',
  contentRequirements: 'Content Requirements',
  pendingConfirmations: 'Pending Confirmations',
};

const ALLOWED_BRIEF_SECTIONS = new Set(Object.keys(BRIEF_SECTION_LABELS));

const PRIORITY_RANK = {
  High: 0,
  Medium: 1,
  Low: 2,
};

function cleanString(value, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function cleanStringArray(value, fallback = []) {
  if (!Array.isArray(value)) return fallback;
  const cleaned = value
    .filter((item) => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Extracts and parses JSON strictly from Claude's text output.
 * Supports raw JSON or JSON wrapped in a single ```json code fence.
 */
export function parseStrictJson(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new AppError('The AI returned an empty response. Please try again.', {
      status: 502,
      code: 'EMPTY_AI_RESPONSE',
      retryable: true,
    });
  }

  let candidate = rawText.trim();

  // Strip a single wrapping markdown code fence if present
  const fenceMatch = candidate.match(/^```(?:json)?\s*\r?\n([\s\S]*?)\r?\n```$/i);
  if (fenceMatch) {
    candidate = fenceMatch[1].trim();
  }

  // If leading/trailing commentary surrounds a JSON object, isolate the outermost object
  if (!candidate.startsWith('{')) {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      candidate = candidate.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    const parsed = JSON.parse(candidate);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Root JSON value must be an object.');
    }
    return parsed;
  } catch {
    throw new AppError(
      'The AI returned a response that could not be validated. Please retry the analysis.',
      { status: 502, code: 'INVALID_AI_JSON', retryable: true }
    );
  }
}

export function validateAndNormalizeAnalysis(rawData) {
  if (!rawData || typeof rawData !== 'object') {
    throw new AppError('Invalid analysis structure returned by AI.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  if (!Array.isArray(rawData.requirements)) {
    throw new AppError('AI response is missing the requirements list.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  const requirements = rawData.requirements
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const rawStatus = cleanString(item.status, 'UNCLEAR').toUpperCase();
      const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'UNCLEAR';

      const rawCategory = cleanString(item.category, 'missing_info').toLowerCase();
      const category = ALLOWED_CATEGORIES.has(rawCategory) ? rawCategory : 'missing_info';

      const title = cleanString(item.title, `Requirement ${idx + 1}`);
      const explanation = cleanString(item.explanation, 'Further clarification is needed.');

      const sourceQuote =
        status === 'MISSING' ? null : cleanString(item.sourceQuote, null);

      const sourceQuotes =
        status === 'MISSING'
          ? []
          : cleanStringArray(item.sourceQuotes, sourceQuote ? [sourceQuote] : []);

      return {
        id: cleanString(item.id, `req-${idx + 1}`),
        category,
        title,
        explanation,
        status,
        sourceQuote,
        sourceQuotes,
        contradiction: Boolean(item.contradiction),
        translationNote: cleanString(item.translationNote, null),
      };
    });

  if (requirements.length === 0) {
    throw new AppError('AI did not extract any requirements. Please retry the analysis.', {
      status: 502,
      code: 'EMPTY_REQUIREMENTS',
      retryable: true,
    });
  }

  const requirementIds = new Map(requirements.map((r) => [r.id, r.title]));

  const rawQuestions = Array.isArray(rawData.clarificationQuestions)
    ? rawData.clarificationQuestions
    : [];

  const clarificationQuestions = rawQuestions
    .filter((q) => q && typeof q === 'object' && cleanString(q.question))
    .map((q, idx) => {
      const rawPriority = cleanString(q.priority, 'Medium');
      const normalizedPriority =
        rawPriority.charAt(0).toUpperCase() + rawPriority.slice(1).toLowerCase();
      const priority = ALLOWED_PRIORITIES.has(normalizedPriority)
        ? normalizedPriority
        : 'Medium';

      const rawImpacts = Array.isArray(q.impactAreas) ? q.impactAreas : [];
      const impactAreas = [];
      for (const area of rawImpacts) {
        if (typeof area !== 'string') continue;
        const normalizedArea =
          area.trim().charAt(0).toUpperCase() + area.trim().slice(1).toLowerCase();
        if (ALLOWED_IMPACT_AREAS.has(normalizedArea) && !impactAreas.includes(normalizedArea)) {
          impactAreas.push(normalizedArea);
        }
      }
      if (impactAreas.length === 0) {
        impactAreas.push('Scope');
      }

      const relId = cleanString(q.relatedRequirementId, null);
      const relTitle =
        cleanString(q.relatedRequirementTitle, null) ||
        (relId && requirementIds.get(relId)) ||
        null;

      return {
        id: cleanString(q.id, `q-${idx + 1}`),
        question: cleanString(q.question),
        priority,
        impactAreas,
        reason: cleanString(
          q.reason,
          `Directly affects project ${impactAreas.join(', ').toLowerCase()}.`
        ),
        relatedRequirementId: relId,
        relatedRequirementTitle: relTitle,
      };
    })
    .sort((a, b) => {
      const priorityDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      if (priorityDiff !== 0) return priorityDiff;
      return b.impactAreas.length - a.impactAreas.length;
    });

  const rawBrief =
    rawData.projectBrief && typeof rawData.projectBrief === 'object'
      ? rawData.projectBrief
      : {};

  const projectBrief = {
    projectOverview: cleanString(rawBrief.projectOverview, 'To be confirmed'),
    projectObjectives: cleanStringArray(rawBrief.projectObjectives, ['To be confirmed']),
    deliverables: cleanStringArray(rawBrief.deliverables, ['To be confirmed']),
    features: cleanStringArray(rawBrief.features, ['To be confirmed']),
    designExpectations: cleanString(rawBrief.designExpectations, 'To be confirmed'),
    technicalConstraints: cleanString(rawBrief.technicalConstraints, 'To be confirmed'),
    deadline: cleanString(rawBrief.deadline, 'To be confirmed'),
    responsibilities: cleanString(rawBrief.responsibilities, 'To be confirmed'),
    contentRequirements: cleanString(rawBrief.contentRequirements, 'To be confirmed'),
    pendingConfirmations: cleanStringArray(rawBrief.pendingConfirmations, []),
  };

  // Auto-populate pending confirmations if empty and there are unclear/missing requirements
  if (projectBrief.pendingConfirmations.length === 0) {
    const openTitles = requirements
      .filter((r) => r.status === 'UNCLEAR' || r.status === 'MISSING')
      .map((r) => r.title);
    projectBrief.pendingConfirmations = openTitles.length > 0 ? openTitles : ['None identified'];
  }

  return {
    summary: cleanString(rawData.summary, 'Client request analysed into structured requirements.'),
    detectedLanguage: cleanString(rawData.detectedLanguage, 'English'),
    requirements,
    clarificationQuestions,
    projectBrief,
  };
}

export function validateAndNormalizeReplyAnalysis(rawData) {
  if (!rawData || typeof rawData !== 'object') {
    throw new AppError('Invalid reply comparison structure returned by AI.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  if (!Array.isArray(rawData.proposedChanges)) {
    throw new AppError('AI response is missing the proposedChanges list.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  const proposedChanges = rawData.proposedChanges
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const rawType = cleanString(item.changeType, 'new_confirmation').toLowerCase();
      const changeType = ALLOWED_CHANGE_TYPES.has(rawType) ? rawType : 'new_confirmation';

      const rawSection = cleanString(item.briefSection, 'pendingConfirmations');
      const briefSection = ALLOWED_BRIEF_SECTIONS.has(rawSection)
        ? rawSection
        : 'pendingConfirmations';

      const rawStatus = cleanString(item.newStatus, 'CONFIRMED').toUpperCase();
      const newStatus = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'CONFIRMED';

      return {
        id: cleanString(item.id, `chg-${idx + 1}`),
        changeType,
        briefSection,
        sectionLabel: BRIEF_SECTION_LABELS[briefSection],
        relatedRequirementId: cleanString(item.relatedRequirementId, null),
        title: cleanString(item.title, `Proposed update ${idx + 1}`),
        previousValue: cleanString(item.previousValue, 'To be confirmed'),
        proposedValue: cleanString(item.proposedValue, 'To be confirmed'),
        replyQuote: cleanString(item.replyQuote, null),
        previousQuote: cleanString(item.previousQuote, null),
        impactNote: cleanString(item.impactNote, 'Review before applying to the brief.'),
        newStatus,
      };
    });

  return {
    replySummary: cleanString(
      rawData.replySummary,
      proposedChanges.length > 0
        ? `Identified ${proposedChanges.length} potential update(s) from the client reply.`
        : 'No new confirmations, changes, or contradictions were detected in the client reply.'
    ),
    proposedChanges,
    remainingOpenQuestions: cleanStringArray(rawData.remainingOpenQuestions, []),
  };
}

export function validateAndNormalizeScopeAnalysis(rawData) {
  if (!rawData || typeof rawData !== 'object') {
    throw new AppError('Invalid scope comparison structure returned by AI.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  if (!Array.isArray(rawData.items)) {
    throw new AppError('AI response is missing the scope comparison items list.', {
      status: 502,
      code: 'INVALID_SCHEMA',
      retryable: true,
    });
  }

  const items = rawData.items
    .filter((item) => item && typeof item === 'object')
    .map((item, idx) => {
      const rawClass = cleanString(item.classification, 'NEEDS_CLARIFICATION').toUpperCase();
      const classification = ALLOWED_SCOPE_LABELS.has(rawClass)
        ? rawClass
        : 'NEEDS_CLARIFICATION';

      return {
        id: cleanString(item.id, `sc-${idx + 1}`),
        title: cleanString(item.title, `Scope item ${idx + 1}`),
        classification,
        baselineReference: cleanString(
          item.baselineReference,
          classification === 'NEW_SCOPE' ? 'Not in approved baseline' : 'Approved baseline'
        ),
        explanation: cleanString(item.explanation, 'Review against the approved project baseline.'),
        potentialImpact: cleanString(
          item.potentialImpact,
          classification === 'WITHIN_SCOPE'
            ? 'No additional impact expected.'
            : 'May affect project scope, complexity, timeline, or cost.'
        ),
        sourceQuote: cleanString(item.sourceQuote, null),
        clarificationQuestion:
          classification === 'WITHIN_SCOPE'
            ? null
            : cleanString(item.clarificationQuestion, null),
      };
    });

  const removedFromScope = Array.isArray(rawData.removedFromScope)
    ? rawData.removedFromScope
        .filter((r) => r && typeof r === 'object' && cleanString(r.title))
        .map((r, idx) => ({
          id: cleanString(r.id, `rem-${idx + 1}`),
          title: cleanString(r.title),
          reason: cleanString(r.reason, 'Mentioned as removed or replaced in the new request.'),
          sourceQuote: cleanString(r.sourceQuote, null),
        }))
    : [];

  const hasNewOrModified = items.some(
    (i) => i.classification === 'NEW_SCOPE' || i.classification === 'MODIFIED_SCOPE'
  );
  const hasScopeCreep = Boolean(rawData.hasScopeCreep) || hasNewOrModified;

  const scopeWarning = hasScopeCreep
    ? cleanString(
        rawData.scopeWarning,
        'Additional or modified requirements may affect project cost, timeline, or complexity. Confirm scope changes with the client before starting work.'
      )
    : null;

  return {
    summary: cleanString(
      rawData.summary,
      items.length > 0
        ? `Compared ${items.length} requirement(s) against the approved baseline scope.`
        : 'No comparable requirements were found in the new request.'
    ),
    hasScopeCreep,
    scopeWarning,
    items,
    removedFromScope,
  };
}
