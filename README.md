# BRIEFREADY

**Turn unclear client requests into clear, structured, editable project briefs.**

Built for **CODEPULSE 48 National Hackathon – Round 2 Functional Product Development**.

---

## What It Does

Clients frequently send incomplete, vague, or contradictory project messages that lead to misunderstandings, wrong assumptions, and rework. **BRIEFREADY** turns those raw messages (including mixed Tamil-English / Tanglish requests) into a reliable, reviewable brief:

1. **Requirement Extraction & Three Status Labels**
   - **Confirmed** (green): Clearly stated in the original message.
   - **Unclear** (amber): Mentioned, but vague, incomplete, or contradictory.
   - **Missing** (red): Relevant project information left out—never given an invented quote.
2. **Exact Source Highlighting**
   - Every quoted phrase returned by Claude is verified character-for-character against the original message on the backend.
   - Clicking any Confirmed or Unclear requirement highlights its exact matching phrase(s) inside the original message panel and scrolls straight to it. Contradictions highlight **both** conflicting statements.
3. **Impact-Ranked Clarification Questions**
   - Generates focused questions for Unclear and Missing requirements only.
   - Ranked strictly by priority (`High`, `Medium`, `Low`) and impact areas (`Scope`, `Cost`, `Deadline`).
   - One-click **Copy Questions** button and direct links back to each related requirement.
4. **Editable Project Brief**
   - Structured 10-section brief using `"To be confirmed"` for unknown items.
   - Tracks **AI generated**, **User edited**, and **Updated from reply** badges per section, with **View AI original**, per-section **Revert**, and **Reset Edits**.
   - **Copy Brief**, **Download .md**, and **Download .txt** export via browser Blob download.
5. **Reply-to-Update**
   - Paste a client's follow-up reply to compare it side by side with the existing brief.
   - Flags **new confirmations**, **changed requirements**, **contradictions**, and **still unclear** items with verified reply quotes.
   - Every change requires explicit **Accept & Apply** or **Reject** (with **Undo**). Original client requests are never overwritten.
6. **Scope Creep Detector (`Scope Analysis` tab)**
   - Lock any project brief as the approved baseline scope, then compare new client requests or change requests against it.
   - Labels items as **Within Scope**, **New Scope**, **Modified Scope**, or **Needs Clarification**, explains qualitative impact (never inventing prices or days), verifies verbatim quotes, and suggests polite client questions.
7. **Before & After Comparison (`Compare Changes` tab)**
   - Generate an updated brief via the existing AI workflow and review **Added**, **Removed**, **Modified**, and **Unchanged** items side by side on desktop (stacked on mobile).
   - Never overwrites the active brief until you click **Accept Changes**; keeps previous versions in session history with one-click **Restore This Version**.
8. **Smart Deadline Assistant (`Deadline` tab)**
   - Detects **Exact**, **Unclear** (`ASAP`, `urgent`, `next week`, `next week kulla`, etc.), **Contradictory**, and **Missing** deadlines.
   - Highlights requirement/deadline conflicts, suggests qualitative milestones, lets you confirm a manual deadline, and saves directly into the brief.
9. **Professional PDF Export (`Export` tab)**
   - Downloads a formatted A4 PDF (`jspdf`) with branding, executive counts, overview, confirmed/unclear/missing requirements, ranked questions, deadline status, scope check, final checklist, and `Page X of Y` footers.
   - Includes **Print / Save as PDF (Unicode)** for crisp Tamil, Hindi, and other non-Latin script rendering.
10. **Voice-to-Brief**
    - Browser-native Web Speech API microphone button beside the client request box (zero audio storage, truthful listening indicator, Stop/Cancel controls, editable transcript, never auto-submits).
11. **Multilingual Support**
    - Choose **English, Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Marathi, Spanish, French, German, Arabic, Portuguese, Japanese, Chinese, Korean**, or enter **any custom language** (`Other language…`).
    - Generates the brief and clarification questions in the chosen output language while preserving **exact verbatim original source quotations** for quote verification.

---

## Tech Stack

- **Frontend:** React 19, Vite, JavaScript, modular CSS
- **Backend:** Node.js, Express 5, `@anthropic-ai/sdk`
- **AI Provider:** Anthropic Claude API **or** free-tier Google Gemini API (`gemini-3.5-flash-lite`), key kept server-side in `.env`
- **Testing:** Built-in Node.js test runner (`node --test`)
- **Storage:** None (no database; requests stay strictly in browser memory during the session)

---

## Project Structure

```text
.
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── env.js              # Safe environment loading & validation
│   │   ├── middleware/
│   │   │   ├── errorHandler.js     # Unified API error responses
│   │   │   ├── security.js         # Security headers, AppError, rate limiter
│   │   │   └── validateRequest.js  # Request body & length validation
│   │   ├── routes/
│   │   │   └── analyzeRoutes.js    # /api/health, /api/analyze, /api/analyze-reply
│   │   ├── services/
│   │   │   ├── claudeService.js    # Claude SDK integration & error mapping
│   │   │   ├── promptBuilder.js    # Untrusted-data XML-delimited prompts
│   │   │   ├── quoteVerifier.js    # Exact verbatim quote verification
│   │   │   └── validator.js        # Strict JSON schema validation & sorting
│   │   ├── app.js                  # Express app configuration
│   │   └── server.js               # Entry point
│   ├── tests/
│   │   ├── api.test.js             # HTTP route, error & prompt-safety tests
│   │   ├── quoteVerifier.test.js   # Verbatim & Unicode/Tanglish quote tests
│   │   ├── sampleCases.test.js     # Tests 1–8 end-to-end validation
│   │   └── validator.test.js       # Schema & question ranking tests
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/             # Modular UI components
│   │   ├── data/
│   │   │   └── sampleRequests.js   # Quick-load demo scenarios (Tests 1–8)
│   │   ├── pages/
│   │   │   ├── HomePage.jsx
│   │   │   └── WorkspacePage.jsx
│   │   ├── services/
│   │   │   └── api.js              # Fetch client with timeout & error handling
│   │   ├── styles/                 # Design tokens, global, layout, components
│   │   ├── utils/
│   │   │   ├── briefExport.js      # Markdown/text formatting & Blob downloads
│   │   │   └── highlightUtils.js   # Safe span segmentation (no raw HTML)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── tests/
│   │   └── utils.test.js           # Highlighting & export helper tests
│   ├── .env.example
│   ├── index.html
│   └── vite.config.js
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## Setup & Installation

### Prerequisites
- Node.js **20+** (tested on Node.js 24)
- npm **10+**
- An Anthropic Claude API key (`ANTHROPIC_API_KEY`)

### 1. Install dependencies

From the project root:

```bash
npm run install:all
```

### 2. Configure environment variables

Copy `backend/.env.example` to `backend/.env` and add your real Claude API key:

```bash
cp backend/.env.example backend/.env
```

Edit `backend/.env`:

```env
# auto prefers free Gemini if GEMINI_API_KEY is set, otherwise Claude
AI_PROVIDER=auto

# FREE option: Google Gemini API (https://aistudio.google.com/apikey)
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite

# Optional Claude API (requires Anthropic API credits)
ANTHROPIC_API_KEY=your_anthropic_api_key_here
CLAUDE_MODEL=claude-sonnet-4-20250514

PORT=5000
ALLOWED_ORIGIN=http://localhost:5173
MAX_INPUT_LENGTH=15000
REQUEST_TIMEOUT_MS=45000
NODE_ENV=development
```

> **Security:** Never commit `.env` or place `ANTHROPIC_API_KEY` in `frontend/.env`.

### 3. Run in development

Open two terminals from the project root:

**Terminal 1 — Backend API (`http://localhost:5000`):**
```bash
npm run dev:backend
```

**Terminal 2 — Frontend UI (`http://localhost:5173`):**
```bash
npm run dev:frontend
```

Vite proxies `/api/*` requests directly to `http://localhost:5000`. The top-right status indicator shows:
- **Claude API ready** (green): Backend is running and `ANTHROPIC_API_KEY` is configured.
- **API key needed** (amber): Backend is running, but `ANTHROPIC_API_KEY` is not set yet.
- **Backend offline** (red): Start the backend server.

---

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health status, model name, AI key presence (never exposes secrets) |
| `POST` | `/api/analyze` | Extracts requirements (supports `outputLanguage`), verifies exact quotes, ranks questions, builds brief |
| `POST` | `/api/analyze-reply` | Compares follow-up client reply against existing brief and returns proposed changes |
| `POST` | `/api/analyze-scope` | Compares a new/change request against the approved baseline scope for scope creep |

---

## Testing

Run backend automated tests (quote verification, strict JSON validation, sample cases 1–8, HTTP security & error handling):

```bash
npm test
```

Run frontend utility tests:

```bash
node --test frontend/tests/utils.test.js
```

Build the production frontend bundle:

```bash
npm run build
```

> **Note:** Unit and API tests inject a test double strictly inside `backend/tests/` so they verify validation and quote logic offline without burning API credits. Production code contains **zero** fake/fallback AI results—if the Claude API call fails or the key is missing, the app preserves the user's message and shows an honest error with a Retry option.

### Built-in Demo Scenarios (Tests 1–8)

Inside the **Workspace**, use the **"Load sample request…"** dropdown to populate the exact test prompts:
1. `"I need a website for my bakery with a contact form."`
2. `"Build a modern website quickly."`
3. `"I need a five-page website with login and payment integration by January 15."`
4. `"I need a simple website ASAP."`
5. `"I need a website with a contact form. The website should not have any contact form."`
6. Tanglish (Tamil-English mixed) bakery website request.
7. `"Need app."`
8. Use **Load sample reply (Test 8)** inside the **Reply-to-Update** tab after analysing Test 3.

---

## Privacy & Security

- **No database storage:** Client requests and briefs exist only in memory in the user's browser tab.
- **Server-side API key:** `ANTHROPIC_API_KEY` is read strictly by the Express backend.
- **Prompt-injection defence:** Client messages and replies are wrapped in XML delimiters (`<untrusted_client_message>`, `<untrusted_client_reply>`) and treated strictly as inert data.
- **Safe rendering:** All text and highlights are rendered through React text nodes—no `dangerouslySetInnerHTML` anywhere.
- **Input limits & headers:** `15,000`-character input cap, `100kb` JSON body limit, rate limiting, CORS origin restriction, and HTTP security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `CSP`).
- Users are reminded in the workspace to remove confidential data (passwords, keys, banking details) before pasting.

---

## Deployment Preparation

### Backend (e.g., Render / Railway / Fly.io)
1. Deploy the `backend/` folder as a Node.js web service.
2. Build command: `npm install`
3. Start command: `npm start`
4. Set environment variables:
   - `ANTHROPIC_API_KEY`: Your Anthropic API key
   - `CLAUDE_MODEL`: `claude-sonnet-4-20250514` (or your preferred Claude model)
   - `ALLOWED_ORIGIN`: Your deployed frontend URL (comma-separated for multiple origins)
   - `NODE_ENV`: `production`
   - `PORT`: Provided automatically by the host

### Frontend (e.g., Vercel / Netlify / Cloudflare Pages)
1. Deploy the `frontend/` folder as a Vite static site.
2. Build command: `npm run build`
3. Output directory: `dist`
4. Set environment variable:
   - `VITE_API_BASE_URL`: Your deployed backend URL (e.g. `https://briefready-api.onrender.com`)

### Post-Deployment Verification Checklist
- Open `https://<your-backend>/api/health` and confirm `"status": "ok"` and `"aiConfigured": true`.
- Open your frontend URL and verify the header pill shows **Claude API ready**.
- Run Test 5 (contradiction) and Test 6 (Tanglish) live to confirm real Claude responses, exact source highlights, ranked questions, brief editing/export, and Reply-to-Update comparison.
