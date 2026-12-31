import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { analyzeScopeCreep } from '../src/services/claudeService.js';
import { validateAndNormalizeScopeAnalysis } from '../src/services/validator.js';

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(r)),
      });
    });
  });
}

function createStubGeminiFetch(jsonPayload) {
  return async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        candidates: [
          {
            content: {
              parts: [{ text: JSON.stringify(jsonPayload) }],
            },
          },
        ],
      };
    },
  });
}

test('Test 1: Scope Creep detects online payment and customer login as NEW_SCOPE', async () => {
  const baselineBrief = {
    projectOverview: 'Five-page business website with a contact form.',
    deliverables: ['Five-page business website'],
    features: ['Contact form'],
  };
  const newRequest = 'Can you also add online payment and customer login?';

  const result = await analyzeScopeCreep(
    { baselineBrief, baselineRequirements: [], newRequest },
    {
      geminiFetchOverride: createStubGeminiFetch({
        summary: 'Two new features were requested outside the approved five-page website baseline.',
        hasScopeCreep: true,
        scopeWarning: 'Adding payment processing and user accounts may increase complexity, time, and cost.',
        items: [
          {
            id: 'sc-1',
            title: 'Online payment',
            classification: 'NEW_SCOPE',
            baselineReference: 'Not in approved baseline',
            explanation: 'Payment integration was not included in the original five-page site scope.',
            potentialImpact: 'Requires payment gateway setup and testing, which may increase cost and timeline.',
            sourceQuote: 'online payment',
            clarificationQuestion: 'Which payment provider would you like to use, and should we scope this as an addition?',
          },
          {
            id: 'sc-2',
            title: 'Customer login',
            classification: 'NEW_SCOPE',
            baselineReference: 'Not in approved baseline',
            explanation: 'Authentication and user accounts are not part of the approved scope.',
            potentialImpact: 'Adds backend authentication and security work, increasing complexity.',
            sourceQuote: 'customer login',
            clarificationQuestion: 'What should customers be able to do once logged in?',
          },
        ],
        removedFromScope: [],
      }),
    }
  );

  assert.equal(result.hasScopeCreep, true);
  assert.equal(result.counts.newScope, 2);
  assert.equal(result.items[0].quoteVerified, true);
  assert.equal(result.items[1].quoteVerified, true);
  assert.ok(result.scopeWarning);
});

test('Test 2: Minor tweak is classified as MODIFIED_SCOPE and strips hallucinated quotes', async () => {
  const baselineBrief = {
    projectOverview: 'Bakery website with a contact form.',
    features: ['Contact form'],
  };
  const newRequest = 'Change the contact form button text to Send Message.';

  const result = await analyzeScopeCreep(
    { baselineBrief, baselineRequirements: [], newRequest },
    {
      geminiFetchOverride: createStubGeminiFetch({
        summary: 'Only a minor text modification to the existing contact form was requested.',
        hasScopeCreep: true,
        items: [
          {
            id: 'sc-1',
            title: 'Contact form button label',
            classification: 'MODIFIED_SCOPE',
            baselineReference: 'Contact form',
            explanation: 'Modifies the label of the existing contact form submit button.',
            potentialImpact: 'Minimal change to existing UI text.',
            sourceQuote: 'Change the contact form button text to Send Message',
            clarificationQuestion: 'Should we update the button label to "Send Message" as requested?',
          },
          {
            id: 'sc-2',
            title: 'Fake extra quote test',
            classification: 'NEEDS_CLARIFICATION',
            sourceQuote: 'nonexistent phrase invented by model',
          },
        ],
        removedFromScope: [],
      }),
    }
  );

  assert.equal(result.counts.newScope, 0);
  assert.equal(result.counts.modifiedScope, 1);
  assert.equal(result.items[0].quoteVerified, true);
  assert.equal(result.items[1].quoteVerified, false);
  assert.equal(result.items[1].sourceQuote, null);
});

test('validateAndNormalizeScopeAnalysis normalizes unknown labels safely', () => {
  const normalized = validateAndNormalizeScopeAnalysis({
    items: [{ title: 'Something', classification: 'UNKNOWN_STATUS' }],
    removedFromScope: [{ title: 'Blog', reason: 'Client asked to drop it.' }],
  });

  assert.equal(normalized.items[0].classification, 'NEEDS_CLARIFICATION');
  assert.equal(normalized.removedFromScope.length, 1);
});

test('POST /api/analyze-scope validates baseline and newRequest and never fakes errors', async () => {
  const failingFetch = async () => ({
    ok: false,
    status: 503,
    async json() {
      return { error: { message: 'Overloaded' } };
    },
  });

  const app = createApp({ geminiFetchOverride: failingFetch });
  const srv = await startTestServer(app);
  try {
    const noBase = await fetch(`${srv.baseUrl}/api/analyze-scope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newRequest: 'Add online payment' }),
    });
    assert.equal(noBase.status, 400);
    assert.equal((await noBase.json()).error.code, 'MISSING_BASELINE');

    const emptyReq = await fetch(`${srv.baseUrl}/api/analyze-scope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baselineBrief: { projectOverview: 'Site' }, newRequest: '   ' }),
    });
    assert.equal(emptyReq.status, 400);
    assert.equal((await emptyReq.json()).error.code, 'EMPTY_INPUT');

    const failRes = await fetch(`${srv.baseUrl}/api/analyze-scope`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        baselineBrief: { projectOverview: 'Five-page website' },
        newRequest: 'Add online payment',
      }),
    });
    assert.equal(failRes.status, 503);
    const failBody = await failRes.json();
    assert.equal(failBody.error.code, 'AI_UNAVAILABLE');
    assert.equal('items' in failBody, false);
  } finally {
    await srv.close();
  }
});
