import test from 'node:test';
import assert from 'node:assert/strict';
import { compareBriefVersions } from '../src/utils/briefDiff.js';

test('Test 3: Before & After detects added project gallery and unchanged portfolio website', () => {
  const before = {
    projectOverview: 'Portfolio website',
    deliverables: ['Portfolio website'],
    features: ['Contact form'],
    deadline: 'To be confirmed',
  };
  const after = {
    projectOverview: 'Portfolio website with a project gallery',
    deliverables: ['Portfolio website', 'Project gallery'],
    features: ['Contact form', 'Project gallery'],
    deadline: 'To be confirmed',
  };

  const diff = compareBriefVersions(before, after);
  const deliv = diff.sections.find((s) => s.key === 'deliverables');
  const feat = diff.sections.find((s) => s.key === 'features');
  const dl = diff.sections.find((s) => s.key === 'deadline');

  assert.equal(deliv.status, 'modified');
  assert.deepEqual(deliv.added, ['Project gallery']);
  assert.deepEqual(deliv.unchanged, ['Portfolio website']);
  assert.deepEqual(feat.added, ['Project gallery']);
  assert.deepEqual(feat.unchanged, ['Contact form']);
  assert.equal(dl.status, 'unchanged');
  assert.ok(diff.counts.added >= 2);
});

test('compareBriefVersions detects removed items and case-insensitive unchanged items', () => {
  const before = {
    features: ['Login', 'Payment integration'],
    deadline: 'January 15',
  };
  const after = {
    features: ['payment integration'],
    deadline: 'To be confirmed',
  };

  const diff = compareBriefVersions(before, after);
  const feat = diff.sections.find((s) => s.key === 'features');
  const dl = diff.sections.find((s) => s.key === 'deadline');

  assert.deepEqual(feat.removed, ['Login']);
  assert.equal(feat.unchanged.length, 1);
  assert.equal(dl.status, 'removed');
});
