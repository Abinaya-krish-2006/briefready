/**
 * Official test scenarios for quick demonstration and verification.
 * Loading a sample only populates the input text area; all analysis
 * comes strictly from the live Claude backend API.
 */
export const SAMPLE_REQUESTS = [
  {
    id: 'test-1',
    label: 'Test 1 — Bakery website with contact form',
    text: 'I need a website for my bakery with a contact form.',
  },
  {
    id: 'test-2',
    label: 'Test 2 — Vague modern website request',
    text: 'Build a modern website quickly.',
  },
  {
    id: 'test-3',
    label: 'Test 3 — Five-page site, login, payments & date',
    text: 'I need a five-page website with login and payment integration by January 15.',
  },
  {
    id: 'test-4',
    label: 'Test 4 — Simple website ASAP',
    text: 'I need a simple website ASAP.',
  },
  {
    id: 'test-5',
    label: 'Test 5 — Contradictory contact form requirement',
    text: 'I need a website with a contact form. The website should not have any contact form.',
  },
  {
    id: 'test-6',
    label: 'Test 6 — Tanglish (Tamil-English mixed)',
    text: 'Enakku oru bakery website venum, contact form irukanum. Design romba clean ah modern ah irukanum. Menu photos naan anupuren, aana budget innum decide pannala, next week kulla mudikkanum.',
  },
  {
    id: 'test-7',
    label: 'Test 7 — Very short request',
    text: 'Need app.',
  },
];

export const SAMPLE_REPLY = {
  label: 'Test 8 — Sample follow-up reply changing requirements',
  text: 'Actually let us launch on February 10 instead of January 15. Skip user login for phase 1, and use Razorpay for payments. I will send the logo and product photos by next Tuesday.',
};
