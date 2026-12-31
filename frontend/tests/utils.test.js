import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHighlightSegments } from '../src/utils/highlightUtils.js';
import {
  formatBriefAsMarkdown,
  formatQuestionsAsText,
  textToBriefValue,
} from '../src/utils/briefExport.js';

test('buildHighlightSegments builds non-overlapping safe text and mark segments', () => {
  const text = 'I need a website with a contact form. The website should not have any contact form.';
  const spans = [
    { start: 17, end: 36 },
    { start: 50, end: 82 },
  ];
  const segments = buildHighlightSegments(text, spans);
  const reconstructed = segments.map((s) => s.text).join('');

  assert.equal(reconstructed, text);
  assert.equal(segments.filter((s) => s.type === 'mark').length, 2);
});

test('buildHighlightSegments merges overlapping spans cleanly without duplication', () => {
  const text = 'Modern bakery website quickly.';
  const spans = [
    { start: 0, end: 13 },
    { start: 7, end: 21 },
  ];
  const segments = buildHighlightSegments(text, spans);
  assert.equal(segments.map((s) => s.text).join(''), text);
  assert.equal(segments.filter((s) => s.type === 'mark').length, 1);
});

test('buildHighlightSegments ignores out-of-bounds spans', () => {
  const text = 'Need app.';
  const segments = buildHighlightSegments(text, [{ start: -1, end: 50 }]);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].type, 'text');
  assert.equal(segments[0].text, text);
});

test('textToBriefValue handles blank values as To be confirmed', () => {
  assert.equal(textToBriefValue('   ', false), 'To be confirmed');
  assert.deepEqual(textToBriefValue('  ', true), ['To be confirmed']);
  assert.deepEqual(textToBriefValue('- Item A\n- Item B\n', true), ['Item A', 'Item B']);
});

test('formatBriefAsMarkdown and formatQuestionsAsText export clean readable text', () => {
  const md = formatBriefAsMarkdown(
    {
      projectOverview: 'Bakery website with contact form',
      features: ['Contact form'],
      deadline: 'To be confirmed',
    },
    { summary: 'Bakery site request', fieldMeta: { deadline: 'user' } }
  );

  assert.ok(md.includes('# Project Brief'));
  assert.ok(md.includes('## Deadline *(Edited)*'));
  assert.ok(md.includes('- Contact form'));

  const qText = formatQuestionsAsText([
    {
      priority: 'High',
      impactAreas: ['Deadline', 'Cost'],
      question: 'What is the launch date?',
      reason: 'Impacts schedule.',
      relatedRequirementTitle: 'Project deadline',
    },
  ]);

  assert.ok(qText.includes('[High Priority | Impact: Deadline, Cost]'));
  assert.ok(qText.includes('What is the launch date?'));
});
