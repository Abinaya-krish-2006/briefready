import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeClientReply,
  analyzeClientRequest,
} from '../src/services/claudeService.js';

function createStubClient(payloadObj) {
  return {
    messages: {
      async create() {
        return {
          content: [{ type: 'text', text: JSON.stringify(payloadObj) }],
        };
      },
    },
  };
}

const SAMPLE_CASES = [
  {
    name: 'Test 1: Bakery website with contact form',
    input: 'I need a website for my bakery with a contact form.',
    modelResponse: {
      summary: 'Client wants a bakery website with a contact form; design, deadline, and budget are missing.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'project_type',
          title: 'Bakery website',
          explanation: 'Clearly requested website for a bakery.',
          status: 'CONFIRMED',
          sourceQuote: 'website for my bakery',
        },
        {
          id: 'req-2',
          category: 'features',
          title: 'Contact form',
          explanation: 'Explicitly requested feature.',
          status: 'CONFIRMED',
          sourceQuote: 'contact form',
        },
        {
          id: 'req-3',
          category: 'deadline',
          title: 'Project deadline',
          explanation: 'No target launch date mentioned.',
          status: 'MISSING',
          sourceQuote: null,
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'When would you like the bakery website to launch?',
          priority: 'High',
          impactAreas: ['Deadline', 'Cost'],
          reason: 'Timeline determines staffing and scope.',
          relatedRequirementId: 'req-3',
        },
      ],
      projectBrief: {
        projectOverview: 'Website for a bakery including a contact form.',
        projectObjectives: ['To be confirmed'],
        deliverables: ['Bakery website with contact form'],
        features: ['Contact form'],
        designExpectations: 'To be confirmed',
        technicalConstraints: 'To be confirmed',
        deadline: 'To be confirmed',
        responsibilities: 'To be confirmed',
        contentRequirements: 'To be confirmed',
        pendingConfirmations: ['Project deadline'],
      },
    },
    assertFn(res) {
      assert.equal(res.counts.confirmed, 2);
      assert.equal(res.counts.missing, 1);
      assert.equal(res.requirements[0].quoteVerified, true);
      assert.equal(res.requirements[2].sourceQuote, null);
    },
  },
  {
    name: 'Test 2: Modern website quickly',
    input: 'Build a modern website quickly.',
    modelResponse: {
      summary: 'Design style and schedule are both vague.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'design',
          title: 'Modern design style',
          explanation: '"modern" is subjective and lacks references.',
          status: 'UNCLEAR',
          sourceQuote: 'modern website',
        },
        {
          id: 'req-2',
          category: 'deadline',
          title: 'Urgent timeline',
          explanation: '"quickly" does not specify a real date.',
          status: 'UNCLEAR',
          sourceQuote: 'quickly',
        },
        {
          id: 'req-3',
          category: 'content',
          title: 'Website copy and images',
          explanation: 'No content provider mentioned.',
          status: 'MISSING',
          sourceQuote: null,
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'What exact launch date do you mean by "quickly"?',
          priority: 'High',
          impactAreas: ['Deadline', 'Cost', 'Scope'],
          reason: 'Rushed timelines can increase cost or reduce scope.',
          relatedRequirementId: 'req-2',
        },
      ],
      projectBrief: { projectOverview: 'Website build; scope and date to be confirmed.' },
    },
    assertFn(res) {
      assert.equal(res.counts.unclear, 2);
      assert.equal(res.counts.missing, 1);
    },
  },
  {
    name: 'Test 3: Five-page site, login, payment, January 15',
    input: 'I need a five-page website with login and payment integration by January 15.',
    modelResponse: {
      summary: 'Scope includes 5 pages, login, payments, and a January 15 target date.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'deliverables',
          title: 'Five-page website',
          explanation: 'Page count is stated clearly.',
          status: 'CONFIRMED',
          sourceQuote: 'five-page website',
        },
        {
          id: 'req-2',
          category: 'features',
          title: 'User login',
          explanation: 'Auth method and roles are not specified.',
          status: 'UNCLEAR',
          sourceQuote: 'login',
        },
        {
          id: 'req-3',
          category: 'features',
          title: 'Payment integration',
          explanation: 'Payment provider and flow are unspecified.',
          status: 'UNCLEAR',
          sourceQuote: 'payment integration',
        },
        {
          id: 'req-4',
          category: 'deadline',
          title: 'Deadline: January 15',
          explanation: 'Specific date is provided.',
          status: 'CONFIRMED',
          sourceQuote: 'by January 15',
        },
      ],
      clarificationQuestions: [],
      projectBrief: { deadline: 'January 15' },
    },
    assertFn(res) {
      assert.equal(res.counts.confirmed, 2);
      assert.equal(res.counts.unclear, 2);
      assert.equal(res.projectBrief.deadline, 'January 15');
    },
  },
  {
    name: 'Test 4: Simple website ASAP',
    input: 'I need a simple website ASAP.',
    modelResponse: {
      summary: 'Very high-level urgent request needing clarification.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'project_type',
          title: 'Simple website',
          explanation: '"simple" does not define page count or functionality.',
          status: 'UNCLEAR',
          sourceQuote: 'simple website',
        },
        {
          id: 'req-2',
          category: 'deadline',
          title: 'ASAP delivery',
          explanation: 'No concrete target date provided.',
          status: 'UNCLEAR',
          sourceQuote: 'ASAP',
        },
      ],
      clarificationQuestions: [],
      projectBrief: {},
    },
    assertFn(res) {
      assert.equal(res.counts.unclear, 2);
      assert.equal(res.requirements[0].quoteVerified, true);
      assert.equal(res.requirements[1].quoteVerified, true);
    },
  },
  {
    name: 'Test 5: Contradictory contact form statements',
    input: 'I need a website with a contact form. The website should not have any contact form.',
    modelResponse: {
      summary: 'Direct contradiction about whether to include a contact form.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'features',
          title: 'Conflicting contact form request',
          explanation: 'Client both requests and forbids a contact form.',
          status: 'UNCLEAR',
          contradiction: true,
          sourceQuote: 'with a contact form',
          sourceQuotes: ['with a contact form', 'should not have any contact form'],
        },
      ],
      clarificationQuestions: [
        {
          id: 'q-1',
          question: 'Should the website include a contact form or leave it out?',
          priority: 'High',
          impactAreas: ['Scope'],
          reason: 'Resolves a direct contradiction in the request.',
          relatedRequirementId: 'req-1',
        },
      ],
      projectBrief: {},
    },
    assertFn(res) {
      assert.equal(res.counts.contradictions, 1);
      assert.equal(res.requirements[0].verifiedSpans.length, 2);
    },
  },
  {
    name: 'Test 6: Tanglish (Tamil-English mixed)',
    input: 'Enakku oru bakery website venum, contact form irukanum. budget innum decide pannala, next week kulla mudikkanum.',
    modelResponse: {
      summary: 'Bakery website with contact form requested in Tanglish; budget undecided and deadline vague.',
      detectedLanguage: 'Tanglish (Tamil-English)',
      requirements: [
        {
          id: 'req-1',
          category: 'project_type',
          title: 'Bakery website',
          explanation: 'Requested a bakery website.',
          status: 'CONFIRMED',
          sourceQuote: 'bakery website venum',
        },
        {
          id: 'req-2',
          category: 'features',
          title: 'Contact form',
          explanation: 'Client asked to include a contact form.',
          status: 'CONFIRMED',
          sourceQuote: 'contact form irukanum',
        },
        {
          id: 'req-3',
          category: 'constraints',
          title: 'Budget undecided',
          explanation: 'Client explicitly stated budget is not decided yet.',
          status: 'UNCLEAR',
          sourceQuote: 'budget innum decide pannala',
        },
      ],
      clarificationQuestions: [],
      projectBrief: {},
    },
    assertFn(res) {
      assert.equal(res.detectedLanguage, 'Tanglish (Tamil-English)');
      assert.equal(res.counts.confirmed, 2);
      assert.equal(res.counts.unclear, 1);
      assert.equal(res.requirements.every((r) => r.quoteVerified), true);
    },
  },
  {
    name: 'Test 7: Very short request',
    input: 'Need app.',
    modelResponse: {
      summary: 'Extremely short request missing platform, scope, and timeline.',
      detectedLanguage: 'English',
      requirements: [
        {
          id: 'req-1',
          category: 'project_type',
          title: 'App (platform unspecified)',
          explanation: 'Does not specify web, iOS, or Android.',
          status: 'UNCLEAR',
          sourceQuote: 'Need app',
        },
        {
          id: 'req-2',
          category: 'features',
          title: 'Core app features',
          explanation: 'No features mentioned.',
          status: 'MISSING',
          sourceQuote: null,
        },
      ],
      clarificationQuestions: [],
      projectBrief: {},
    },
    assertFn(res) {
      assert.equal(res.requirements[0].quoteVerified, true);
      assert.equal(res.requirements[1].sourceQuote, null);
    },
  },
];

for (const tc of SAMPLE_CASES) {
  test(tc.name, async () => {
    const res = await analyzeClientRequest(tc.input, {
      clientOverride: createStubClient(tc.modelResponse),
    });
    assert.equal(res.originalRequest, tc.input);
    tc.assertFn(res);
  });
}

test('Test 8: Client reply changes earlier requirements side by side', async () => {
  const originalRequest =
    'I need a five-page website with login and payment integration by January 15.';
  const clientReply = 'Actually launch on February 10 and skip login for phase 1.';

  const res = await analyzeClientReply(
    {
      originalRequest,
      currentBrief: { deadline: 'January 15', features: ['User login', 'Payment integration'] },
      currentRequirements: [{ id: 'req-4', title: 'Deadline', status: 'CONFIRMED' }],
      clientReply,
    },
    {
      clientOverride: createStubClient({
        replySummary: 'Deadline shifted and login deferred.',
        proposedChanges: [
          {
            id: 'chg-1',
            changeType: 'change',
            briefSection: 'deadline',
            relatedRequirementId: 'req-4',
            title: 'Move launch deadline',
            previousValue: 'January 15',
            proposedValue: 'February 10',
            replyQuote: 'launch on February 10',
            previousQuote: 'by January 15',
            impactNote: 'Relieves schedule pressure.',
            newStatus: 'CONFIRMED',
          },
          {
            id: 'chg-2',
            changeType: 'change',
            briefSection: 'features',
            title: 'Defer login',
            previousValue: 'User login',
            proposedValue: 'Removed from phase 1',
            replyQuote: 'skip login for phase 1',
            previousQuote: 'login',
            impactNote: 'Reduces scope and cost.',
            newStatus: 'CONFIRMED',
          },
        ],
        remainingOpenQuestions: ['Which payment provider should we integrate?'],
      }),
    }
  );

  assert.equal(res.counts.changes, 2);
  assert.equal(res.proposedChanges[0].replyQuoteVerified, true);
  assert.equal(res.proposedChanges[0].previousQuoteVerified, true);
  assert.equal(res.proposedChanges[1].replyQuoteVerified, true);
  assert.equal(res.remainingOpenQuestions.length, 1);
});
