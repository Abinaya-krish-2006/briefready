import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeDeadline } from '../src/utils/deadlineAnalyzer.js';

test('Test 4: ASAP deadline is marked UNCLEAR with exact-date question', () => {
  const res = analyzeDeadline({
    originalRequest: 'Complete this project ASAP.',
    requirements: [],
    brief: { projectOverview: 'Website build' },
  });

  assert.equal(res.status, 'UNCLEAR');
  assert.equal(res.statusLabel, 'Unclear');
  assert.match(res.detectedExpression, /ASAP/i);
  assert.equal(
    res.suggestedQuestion,
    'What is the exact date you need the website to be completed and published?'
  );
  assert.ok(res.milestones.length >= 4);
});

test('Test 5: Exact deadline is displayed verbatim without alteration', () => {
  const res = analyzeDeadline({
    originalRequest: 'Deliver the website by 20 January 2027.',
    requirements: [],
    brief: { projectOverview: 'Website build' },
  });

  assert.equal(res.status, 'EXACT');
  assert.equal(res.exactDateText, '20 January 2027');
  assert.equal(res.suggestedQuestion, null);
});

test('Missing deadline returns MISSING status and question', () => {
  const res = analyzeDeadline({
    originalRequest: 'I need a bakery website with a contact form.',
    requirements: [],
    brief: { projectOverview: 'Bakery website' },
  });

  assert.equal(res.status, 'MISSING');
  assert.ok(res.suggestedQuestion);
});

test('Tanglish vague deadline and complex scope conflict are detected', () => {
  const res = analyzeDeadline({
    originalRequest: 'Enakku payment integration venum, next week kulla mudikkanum.',
    requirements: [{ category: 'content', status: 'MISSING', title: 'Content provider', explanation: 'Missing' }],
    brief: { features: ['Payment integration'] },
  });

  assert.equal(res.status, 'UNCLEAR');
  assert.ok(res.conflicts.length >= 2);
});

test('Contradictory multiple dates are flagged CONTRADICTORY', () => {
  const res = analyzeDeadline({
    originalRequest: 'Launch on January 15, no actually deliver by February 10.',
    requirements: [],
    brief: {},
  });

  assert.equal(res.status, 'CONTRADICTORY');
  assert.ok(res.suggestedQuestion);
});

test('Manual deadline overrides status to Confirmed (Manual)', () => {
  const res = analyzeDeadline({
    originalRequest: 'Build a website ASAP.',
    requirements: [],
    brief: {},
    manualDeadline: '20 January 2027',
  });

  assert.equal(res.status, 'EXACT');
  assert.equal(res.statusLabel, 'Confirmed (Manual)');
  assert.equal(res.exactDateText, '20 January 2027');
});
