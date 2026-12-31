import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseStrictJson,
  validateAndNormalizeAnalysis,
  validateAndNormalizeReplyAnalysis,
} from '../src/services/validator.js';

test('parseStrictJson handles raw JSON and markdown code fences', () => {
  const raw = parseStrictJson('{"ok": true}');
  assert.equal(raw.ok, true);

  const fenced = parseStrictJson('```json\n{"ok": "yes"}\n```');
  assert.equal(fenced.ok, 'yes');
});

test('parseStrictJson throws on empty or non-JSON text', () => {
  assert.throws(() => parseStrictJson(''), { code: 'EMPTY_AI_RESPONSE' });
  assert.throws(() => parseStrictJson('Sorry, I cannot help with that.'), {
    code: 'INVALID_AI_JSON',
  });
});

test('validateAndNormalizeAnalysis sorts questions by priority then impact count', () => {
  const normalized = validateAndNormalizeAnalysis({
    summary: 'Test summary',
    detectedLanguage: 'English',
    requirements: [
      {
        id: 'req-1',
        category: 'deadline',
        title: 'Launch date',
        explanation: 'Missing concrete date.',
        status: 'MISSING',
        sourceQuote: 'should be removed',
      },
      {
        id: 'req-2',
        category: 'features',
        title: 'Payment gateway',
        explanation: 'Unclear provider.',
        status: 'unclear',
        sourceQuote: 'payment integration',
      },
    ],
    clarificationQuestions: [
      {
        id: 'q-low',
        question: 'Do you have a preferred font?',
        priority: 'Low',
        impactAreas: ['Scope'],
        relatedRequirementId: 'req-2',
      },
      {
        id: 'q-med',
        question: 'Who will supply images?',
        priority: 'Medium',
        impactAreas: ['Deadline'],
      },
      {
        id: 'q-high-1',
        question: 'Which payment provider?',
        priority: 'High',
        impactAreas: ['Scope'],
      },
      {
        id: 'q-high-3',
        question: 'What is the target deadline?',
        priority: 'High',
        impactAreas: ['Scope', 'Cost', 'Deadline'],
        relatedRequirementId: 'req-1',
      },
    ],
    projectBrief: {},
  });

  assert.equal(normalized.requirements[0].sourceQuote, null);
  assert.equal(normalized.requirements[1].status, 'UNCLEAR');
  assert.deepEqual(
    normalized.clarificationQuestions.map((q) => q.id),
    ['q-high-3', 'q-high-1', 'q-med', 'q-low']
  );
  assert.equal(normalized.projectBrief.projectOverview, 'To be confirmed');
  assert.equal(normalized.projectBrief.deadline, 'To be confirmed');
  assert.deepEqual(normalized.projectBrief.deliverables, ['To be confirmed']);
  assert.ok(normalized.projectBrief.pendingConfirmations.includes('Launch date'));
});

test('validateAndNormalizeReplyAnalysis validates sections and change types', () => {
  const result = validateAndNormalizeReplyAnalysis({
    replySummary: 'Deadline moved and login dropped.',
    proposedChanges: [
      {
        id: 'chg-1',
        changeType: 'CHANGE',
        briefSection: 'deadline',
        title: 'Updated deadline',
        previousValue: 'January 15',
        proposedValue: 'February 10',
        replyQuote: 'February 10',
        previousQuote: 'January 15',
        impactNote: 'Adds 26 days to schedule.',
        newStatus: 'confirmed',
      },
      {
        id: 'chg-2',
        changeType: 'unknown_type',
        briefSection: 'notARealSection',
        title: 'Fallback check',
        previousValue: '',
        proposedValue: 'Needs info',
      },
    ],
    remainingOpenQuestions: ['Which hosting provider?'],
  });

  assert.equal(result.proposedChanges[0].changeType, 'change');
  assert.equal(result.proposedChanges[0].sectionLabel, 'Deadline');
  assert.equal(result.proposedChanges[1].changeType, 'new_confirmation');
  assert.equal(result.proposedChanges[1].briefSection, 'pendingConfirmations');
  assert.equal(result.proposedChanges[1].previousValue, 'To be confirmed');
});
