import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findExactQuoteSpans,
  verifyProposedChangesQuotes,
  verifyRequirementsQuotes,
} from '../src/services/quoteVerifier.js';

test('findExactQuoteSpans matches verbatim substring with exact indices', () => {
  const source = 'I need a website for my bakery with a contact form.';
  const res = findExactQuoteSpans(source, 'contact form');

  assert.equal(res.verified, true);
  assert.equal(res.exactQuote, 'contact form');
  assert.equal(source.slice(res.spans[0].start, res.spans[0].end), 'contact form');
});

test('findExactQuoteSpans returns original casing slice on case-insensitive match', () => {
  const source = 'Build a Modern Website quickly.';
  const res = findExactQuoteSpans(source, 'modern website');

  assert.equal(res.verified, true);
  assert.equal(res.exactQuote, 'Modern Website');
  assert.equal(source.slice(res.spans[0].start, res.spans[0].end), 'Modern Website');
});

test('findExactQuoteSpans rejects invented or paraphrased quotes', () => {
  const source = 'I need a website for my bakery with a contact form.';
  const res = findExactQuoteSpans(source, 'online cake ordering system');

  assert.equal(res.verified, false);
  assert.equal(res.exactQuote, null);
  assert.deepEqual(res.spans, []);
});

test('findExactQuoteSpans supports Tanglish and Tamil Unicode text verbatim', () => {
  const source = 'Enakku oru bakery website venum, contact form irukanum. அடுத்த வாரம் முடிக்கணும்.';
  const tanglish = findExactQuoteSpans(source, 'bakery website venum');
  const tamil = findExactQuoteSpans(source, 'அடுத்த வாரம் முடிக்கணும்');

  assert.equal(tanglish.verified, true);
  assert.equal(source.slice(tanglish.spans[0].start, tanglish.spans[0].end), 'bakery website venum');
  assert.equal(tamil.verified, true);
  assert.equal(source.slice(tamil.spans[0].start, tamil.spans[0].end), 'அடுத்த வாரம் முடிக்கணும்');
});

test('verifyRequirementsQuotes strips quotes from MISSING items always', () => {
  const source = 'I need a simple website ASAP.';
  const verified = verifyRequirementsQuotes(
    [
      {
        id: 'req-1',
        status: 'MISSING',
        sourceQuote: 'simple website',
        sourceQuotes: ['ASAP'],
      },
    ],
    source
  );

  assert.equal(verified[0].sourceQuote, null);
  assert.deepEqual(verified[0].sourceQuotes, []);
  assert.deepEqual(verified[0].verifiedSpans, []);
  assert.equal(verified[0].quoteVerified, false);
  assert.equal(verified[0].quoteStatus, 'not_applicable');
});

test('verifyRequirementsQuotes keeps both verified phrases on contradiction (Test 5)', () => {
  const source = 'I need a website with a contact form. The website should not have any contact form.';
  const verified = verifyRequirementsQuotes(
    [
      {
        id: 'req-1',
        status: 'UNCLEAR',
        contradiction: true,
        sourceQuote: 'with a contact form',
        sourceQuotes: ['with a contact form', 'should not have any contact form', 'invented phrase'],
      },
    ],
    source
  );

  assert.equal(verified[0].quoteVerified, true);
  assert.deepEqual(verified[0].sourceQuotes, [
    'with a contact form',
    'should not have any contact form',
  ]);
  assert.equal(verified[0].verifiedSpans.length, 2);
  assert.ok(verified[0].quoteWarning);
});

test('verifyRequirementsQuotes removes hallucinated quotes on CONFIRMED items', () => {
  const source = 'Need app.';
  const verified = verifyRequirementsQuotes(
    [
      {
        id: 'req-1',
        status: 'CONFIRMED',
        sourceQuote: 'mobile iOS app with login',
        sourceQuotes: ['mobile iOS app with login'],
      },
    ],
    source
  );

  assert.equal(verified[0].quoteVerified, false);
  assert.equal(verified[0].sourceQuote, null);
  assert.equal(verified[0].quoteStatus, 'unverified');
});

test('verifyProposedChangesQuotes checks replyQuote against reply and previousQuote against original', () => {
  const original = 'I need a five-page website with login and payment integration by January 15.';
  const reply = 'Actually launch on February 10 instead of January 15.';
  const res = verifyProposedChangesQuotes(
    [
      {
        id: 'chg-1',
        replyQuote: 'launch on February 10',
        previousQuote: 'by January 15',
      },
      {
        id: 'chg-2',
        replyQuote: 'budget is $5000',
        previousQuote: 'no budget',
      },
    ],
    reply,
    original
  );

  assert.equal(res[0].replyQuoteVerified, true);
  assert.equal(res[0].previousQuoteVerified, true);
  assert.equal(res[1].replyQuoteVerified, false);
  assert.equal(res[1].replyQuote, null);
  assert.equal(res[1].previousQuoteVerified, false);
  assert.equal(res[1].previousQuote, null);
});
