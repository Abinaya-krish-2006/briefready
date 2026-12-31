import test from 'node:test';
import assert from 'node:assert/strict';
import { buildExportChecklist, hasNonLatinScript } from '../src/utils/pdfExport.js';

test('hasNonLatinScript detects Tamil and Hindi Unicode text accurately', () => {
  assert.equal(hasNonLatinScript('Bakery website with contact form'), false);
  assert.equal(hasNonLatinScript('பேக்கரி இணையதளம்'), true);
  assert.equal(hasNonLatinScript('बेकरी वेबसाइट'), true);
});

test('buildExportChecklist reflects live brief, deadline, and scope state', () => {
  const checklist = buildExportChecklist({
    brief: { contentRequirements: 'Client will provide logo and text.' },
    requirements: [
      { status: 'CONFIRMED', title: 'Bakery site' },
      { status: 'UNCLEAR', title: 'Simple design' },
    ],
    deadlineInfo: { status: 'EXACT', exactDateText: '20 January 2027' },
    baselineScope: { approvedAt: new Date().toISOString() },
    scopeResult: { hasScopeCreep: true, counts: { newScope: 1, modifiedScope: 0 } },
  });

  assert.equal(checklist.length, 6);
  assert.equal(checklist[0].done, false); // 1 unclear remaining
  assert.equal(checklist[1].done, true); // 0 missing
  assert.equal(checklist[2].done, true); // exact deadline
  assert.equal(checklist[3].done, true); // content confirmed
  assert.equal(checklist[4].done, true); // baseline approved
  assert.equal(checklist[5].done, false); // scope creep detected
});
