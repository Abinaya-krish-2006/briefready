import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { analyzeClientRequest } from '../src/services/claudeService.js';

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

test('Test 9: Tamil output language preserves original verbatim Tanglish quotes and translationNote', async () => {
  let capturedPrompt = '';
  const clientMessage = 'Enakku oru bakery website venum, contact form irukanum.';

  const stubGeminiFetch = async (_url, init) => {
    const parsedBody = JSON.parse(init.body);
    capturedPrompt = parsedBody.contents[0].parts[0].text;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'தொடர்பு படிவத்துடன் கூடிய பேக்கரி இணையதளம் கோரப்பட்டுள்ளது.',
                      detectedLanguage: 'Tanglish (Tamil-English)',
                      requirements: [
                        {
                          id: 'req-1',
                          category: 'project_type',
                          title: 'பேக்கரி இணையதளம்',
                          explanation: 'வாடிக்கையாளர் பேக்கரி இணையதளம் கேட்டுள்ளார்.',
                          status: 'CONFIRMED',
                          sourceQuote: 'bakery website venum',
                          translationNote: null,
                        },
                        {
                          id: 'req-2',
                          category: 'features',
                          title: 'தொடர்பு படிவம் (Contact form)',
                          explanation: 'இணையதளத்தில் contact form சேர்க்கப்பட வேண்டும்.',
                          status: 'CONFIRMED',
                          sourceQuote: 'contact form irukanum',
                          translationNote: 'Mixed Tanglish phrase reviewed.',
                        },
                      ],
                      clarificationQuestions: [
                        {
                          id: 'q-1',
                          question: 'இணையதளத்திற்கு தேவையான பட்ஜெட் என்ன?',
                          priority: 'High',
                          impactAreas: ['Cost', 'Scope'],
                          reason: 'பட்ஜெட் திட்டத்தின் அளவை தீர்மானிக்க உதவும்.',
                        },
                      ],
                      projectBrief: {
                        projectOverview: 'தொடர்பு படிவத்துடன் கூடிய பேக்கரி இணையதளம்.',
                        deliverables: ['பேக்கரி இணையதளம்'],
                        features: ['Contact form'],
                      },
                    }),
                  },
                ],
              },
            },
          ],
        };
      },
    };
  };

  const res = await analyzeClientRequest(clientMessage, {
    geminiFetchOverride: stubGeminiFetch,
    outputLanguage: 'Tamil',
  });

  assert.ok(capturedPrompt.includes('Tamil'));
  assert.ok(capturedPrompt.includes('Do NOT translate quotes'));
  assert.equal(res.outputLanguage, 'Tamil');
  assert.equal(res.requirements[0].quoteVerified, true);
  assert.equal(res.requirements[0].sourceQuote, 'bakery website venum');
  assert.equal(res.requirements[1].quoteVerified, true);
  assert.equal(res.requirements[1].translationNote, 'Mixed Tanglish phrase reviewed.');
});

test('POST /api/analyze forwards custom outputLanguage safely', async () => {
  let receivedPrompt = '';
  const stubFetch = async (_url, init) => {
    receivedPrompt = JSON.parse(init.body).contents[0].parts[0].text;
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Resumen en español.',
                      detectedLanguage: 'English',
                      requirements: [
                        {
                          id: 'req-1',
                          category: 'project_type',
                          title: 'Sitio web',
                          explanation: 'Solicitado claramente.',
                          status: 'CONFIRMED',
                          sourceQuote: 'need a website',
                        },
                      ],
                      clarificationQuestions: [],
                      projectBrief: {},
                    }),
                  },
                ],
              },
            },
          ],
        };
      },
    };
  };

  const app = createApp({ geminiFetchOverride: stubFetch });
  const srv = await startTestServer(app);
  try {
    const res = await fetch(`${srv.baseUrl}/api/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clientMessage: 'I need a website for my bakery.',
        outputLanguage: 'Spanish',
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.outputLanguage, 'Spanish');
    assert.equal(body.requirements[0].quoteVerified, true);
    assert.ok(receivedPrompt.includes('Spanish'));
  } finally {
    await srv.close();
  }
});
