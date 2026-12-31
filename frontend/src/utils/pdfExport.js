import { jsPDF } from 'jspdf';
import { analyzeDeadline } from './deadlineAnalyzer.js';
import { BRIEF_FIELDS, briefValueToText, formatBriefAsMarkdown } from './briefExport.js';

const NAVY = [15, 39, 68];
const BLUE = [37, 99, 235];
const TEXT = [15, 23, 42];
const BODY = [51, 65, 85];
const MUTED = [100, 116, 139];
const BORDER = [226, 232, 240];
const SURFACE = [247, 249, 252];
const GREEN = [22, 101, 52];
const AMBER = [146, 64, 14];
const RED = [153, 27, 27];

export function hasNonLatinScript(text = '') {
  // Detects Tamil, Hindi, Telugu, Malayalam, Kannada, Bengali, Arabic, CJK, Cyrillic, etc.
  return /[^\u0000-\u024F\u2000-\u206F]/.test(String(text || ''));
}

export function buildExportChecklist({
  brief = {},
  requirements = [],
  deadlineInfo = null,
  baselineScope = null,
  scopeResult = null,
}) {
  const unclearCount = requirements.filter((r) => r.status === 'UNCLEAR').length;
  const missingCount = requirements.filter((r) => r.status === 'MISSING').length;
  const deadlineConfirmed = deadlineInfo?.status === 'EXACT';
  const hasContent =
    typeof brief.contentRequirements === 'string' &&
    brief.contentRequirements.trim().toLowerCase() !== 'to be confirmed';

  return [
    {
      label: 'All unclear requirements clarified with client',
      done: unclearCount === 0,
      detail: unclearCount > 0 ? `${unclearCount} unclear item(s) pending` : 'None remaining',
    },
    {
      label: 'All missing project details confirmed',
      done: missingCount === 0,
      detail: missingCount > 0 ? `${missingCount} missing item(s) pending` : 'None remaining',
    },
    {
      label: 'Exact delivery deadline confirmed',
      done: deadlineConfirmed,
      detail: deadlineConfirmed
        ? `Confirmed: ${deadlineInfo.exactDateText}`
        : `Status: ${deadlineInfo?.statusLabel || 'Missing'}`,
    },
    {
      label: 'Content provider and assets confirmed',
      done: hasContent,
      detail: hasContent ? 'Specified in brief' : 'To be confirmed',
    },
    {
      label: 'Baseline project scope approved',
      done: Boolean(baselineScope),
      detail: baselineScope ? 'Approved as baseline' : 'Not yet approved',
    },
    {
      label: 'Out-of-scope requests reviewed',
      done: !scopeResult || !scopeResult.hasScopeCreep,
      detail: scopeResult
        ? scopeResult.hasScopeCreep
          ? `${scopeResult.counts.newScope} new, ${scopeResult.counts.modifiedScope} modified`
          : 'All checked items within scope'
        : 'Not yet checked',
    },
  ];
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createDocHelpers(doc) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const topY = 18;
  const bottomLimit = pageHeight - 18;
  const contentWidth = pageWidth - marginX * 2;
  let y = topY;

  const ensureSpace = (neededMm) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = topY;
    }
  };

  const addSectionHeading = (numberText, titleText) => {
    ensureSpace(16);
    y += 5;
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, marginX + contentWidth, y);
    y += 6;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...BLUE);
    doc.text(numberText, marginX, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...NAVY);
    doc.text(titleText, marginX + 10, y);
    y += 6.5;
  };

  const addParagraph = (text, { fontSize = 9.5, color = BODY, bold = false, indent = 0, spaceAfter = 3 } = {}) => {
    const safeText = String(text || 'To be confirmed').trim() || 'To be confirmed';
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(safeText, contentWidth - indent);
    const lineHeight = fontSize * 0.46;

    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, marginX + indent, y);
      y += lineHeight;
    }
    y += spaceAfter;
  };

  const addBulletList = (items, { color = BODY, bulletColor = NAVY, spaceAfter = 3 } = {}) => {
    const list = Array.isArray(items) && items.length > 0 ? items : ['To be confirmed'];
    for (const item of list) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      const lines = doc.splitTextToSize(String(item || ''), contentWidth - 7);
      const lineHeight = 4.4;
      ensureSpace(lines.length * lineHeight + 2);
      doc.setTextColor(...bulletColor);
      doc.text('•', marginX + 1.5, y);
      doc.setTextColor(...color);
      lines.forEach((line, idx) => {
        doc.text(line, marginX + 6, y);
        y += lineHeight;
        if (idx < lines.length - 1 && y > bottomLimit) {
          doc.addPage();
          y = topY;
        }
      });
    }
    y += spaceAfter;
  };

  const addRequirementBlock = (items, badgeColor, emptyMessage) => {
    if (!items || items.length === 0) {
      addParagraph(emptyMessage, { color: MUTED, spaceAfter: 3 });
      return;
    }
    for (const req of items) {
      const titleLines = doc.splitTextToSize(String(req.title || ''), contentWidth - 8);
      const explLines = doc.splitTextToSize(String(req.explanation || ''), contentWidth - 8);
      const estHeight = titleLines.length * 4.5 + explLines.length * 4.2 + (req.quoteVerified ? 9 : 4);
      ensureSpace(Math.min(estHeight, 34));

      doc.setDrawColor(...badgeColor);
      doc.setLineWidth(0.9);
      doc.line(marginX, y - 2.5, marginX, y + Math.min(estHeight - 5, 22));

      addParagraph(req.title, { fontSize: 9.8, color: TEXT, bold: true, indent: 4, spaceAfter: 1 });
      addParagraph(req.explanation, { fontSize: 9, color: BODY, indent: 4, spaceAfter: 1.5 });
      if (req.status !== 'MISSING' && req.quoteVerified && req.sourceQuote) {
        addParagraph(`Source quote: "${req.sourceQuote}"`, {
          fontSize: 8.5,
          color: MUTED,
          indent: 4,
          spaceAfter: 2.5,
        });
      } else {
        y += 1.5;
      }
    }
  };

  const addFooters = () => {
    const totalPages = doc.getNumberOfPages();
    for (let page = 1; page <= totalPages; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.25);
      doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text('BRIEFREADY — Structured Project Brief', marginX, pageHeight - 8);
      doc.text(`Page ${page} of ${totalPages}`, pageWidth - marginX, pageHeight - 8, {
        align: 'right',
      });
    }
  };

  return {
    pageWidth,
    marginX,
    contentWidth,
    getY: () => y,
    setY: (val) => { y = val; },
    ensureSpace,
    addSectionHeading,
    addParagraph,
    addBulletList,
    addRequirementBlock,
    addFooters,
  };
}

/**
 * Generates and downloads a formatted, paginated A4 PDF using live BRIEFREADY data.
 */
export function downloadBriefPdf({
  analysis,
  brief,
  requirements = [],
  questions = [],
  manualDeadline = '',
  baselineScope = null,
  scopeResult = null,
}) {
  if (!analysis || !brief) {
    throw new Error('Generate a project brief before exporting a PDF.');
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const h = createDocHelpers(doc);

  const deadlineInfo = analyzeDeadline({
    originalRequest: analysis.originalRequest,
    requirements,
    brief,
    manualDeadline,
  });

  const checklist = buildExportChecklist({
    brief,
    requirements,
    deadlineInfo,
    baselineScope,
    scopeResult,
  });

  // Top navy branding strip
  doc.setFillColor(...NAVY);
  doc.rect(0, 0, h.pageWidth, 34, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(191, 219, 254);
  doc.text('BRIEFREADY', h.marginX, 12);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(255, 255, 255);
  doc.text('Project Brief Document', h.marginX, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(226, 232, 240);
  const dateLabel = new Date().toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  doc.text(
    `Generated on ${dateLabel}   |   Baseline: ${baselineScope ? 'Approved' : 'Draft'}   |   Language: ${analysis.detectedLanguage || 'English'}`,
    h.marginX,
    28.5
  );

  h.setY(44);

  // Executive counts box
  const confirmed = requirements.filter((r) => r.status === 'CONFIRMED');
  const unclear = requirements.filter((r) => r.status === 'UNCLEAR');
  const missing = requirements.filter((r) => r.status === 'MISSING');

  doc.setFillColor(...SURFACE);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(h.marginX, h.getY() - 3, h.contentWidth, 16, 2, 2, 'FD');

  const statW = h.contentWidth / 4;
  const stats = [
    { label: 'CONFIRMED', val: String(confirmed.length), color: GREEN },
    { label: 'UNCLEAR', val: String(unclear.length), color: AMBER },
    { label: 'MISSING', val: String(missing.length), color: RED },
    { label: 'QUESTIONS', val: String(questions.length), color: BLUE },
  ];
  stats.forEach((s, idx) => {
    const cx = h.marginX + statW * idx + 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...s.color);
    doc.text(s.val, cx, h.getY() + 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...MUTED);
    doc.text(s.label, cx, h.getY() + 9);
  });
  h.setY(h.getY() + 19);

  // 01 Project Overview
  h.addSectionHeading('01', 'Project Overview');
  h.addParagraph(brief.projectOverview, { fontSize: 10, color: TEXT, spaceAfter: 3 });
  if (analysis.summary) {
    h.addParagraph(`Analysis summary: ${analysis.summary}`, { fontSize: 9, color: MUTED });
  }

  // 02 Project Objectives & Deliverables
  h.addSectionHeading('02', 'Project Objectives & Deliverables');
  h.addParagraph('Objectives', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1.5 });
  h.addBulletList(brief.projectObjectives);
  h.addParagraph('Deliverables', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1.5 });
  h.addBulletList(brief.deliverables);
  h.addParagraph('Features', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1.5 });
  h.addBulletList(brief.features);

  // Additional brief metadata
  h.addParagraph('Design Expectations', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1 });
  h.addParagraph(brief.designExpectations);
  h.addParagraph('Technical Constraints', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1 });
  h.addParagraph(brief.technicalConstraints);
  h.addParagraph('Responsibilities', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1 });
  h.addParagraph(brief.responsibilities);
  h.addParagraph('Content Requirements', { fontSize: 9.5, color: NAVY, bold: true, spaceAfter: 1 });
  h.addParagraph(brief.contentRequirements);

  // 03 Confirmed Requirements
  h.addSectionHeading('03', `Confirmed Requirements (${confirmed.length})`);
  h.addRequirementBlock(confirmed, GREEN, 'No confirmed requirements extracted.');

  // 04 Unclear Requirements
  h.addSectionHeading('04', `Unclear Requirements (${unclear.length})`);
  h.addRequirementBlock(unclear, AMBER, 'No unclear requirements flagged.');

  // 05 Missing Information
  h.addSectionHeading('05', `Missing Information (${missing.length})`);
  h.addRequirementBlock(missing, RED, 'No missing information identified.');

  // 06 Clarification Questions
  h.addSectionHeading('06', `Impact-Ranked Clarification Questions (${questions.length})`);
  if (questions.length === 0) {
    h.addParagraph('No clarification questions pending.', { color: MUTED });
  } else {
    questions.forEach((q, idx) => {
      const pColor = q.priority === 'High' ? RED : q.priority === 'Medium' ? AMBER : NAVY;
      const impacts = Array.isArray(q.impactAreas) ? q.impactAreas.join(', ') : 'Scope';
      h.addParagraph(`${idx + 1}. [${q.priority} Priority | ${impacts}] ${q.question}`, {
        fontSize: 9.5,
        color: TEXT,
        bold: true,
        spaceAfter: 1,
      });
      if (q.reason) {
        h.addParagraph(`Why it matters: ${q.reason}`, {
          fontSize: 8.8,
          color: MUTED,
          indent: 4,
          spaceAfter: 2.5,
        });
      }
    });
  }

  // 07 Deadline Information
  h.addSectionHeading('07', 'Deadline Information');
  h.addParagraph(`Status: ${deadlineInfo.statusLabel}`, { fontSize: 9.8, color: NAVY, bold: true, spaceAfter: 1 });
  h.addParagraph(
    `Brief deadline: ${brief.deadline || 'To be confirmed'}`,
    { fontSize: 9.5, color: TEXT, spaceAfter: 1.5 }
  );
  h.addParagraph(deadlineInfo.reason, { fontSize: 9, color: BODY });
  if (deadlineInfo.suggestedQuestion) {
    h.addParagraph(`Suggested question: ${deadlineInfo.suggestedQuestion}`, {
      fontSize: 9,
      color: BLUE,
    });
  }
  if (deadlineInfo.conflicts.length > 0) {
    h.addParagraph('Potential conflicts:', { fontSize: 9, color: AMBER, bold: true, spaceAfter: 1 });
    h.addBulletList(deadlineInfo.conflicts, { color: AMBER, bulletColor: AMBER });
  }

  // 08 Scope Information (when available)
  h.addSectionHeading('08', 'Scope Status & Change Check');
  h.addParagraph(
    baselineScope
      ? `Approved baseline saved at ${new Date(baselineScope.approvedAt).toLocaleString()}.`
      : 'Baseline scope has not been formally approved yet.',
    { fontSize: 9.2, color: BODY }
  );
  if (scopeResult) {
    h.addParagraph(scopeResult.summary, { fontSize: 9.2, color: TEXT });
    if (scopeResult.scopeWarning) {
      h.addParagraph(`Warning: ${scopeResult.scopeWarning}`, { fontSize: 9, color: AMBER, bold: true });
    }
    const scopeLines = (scopeResult.items || []).map(
      (item) => `[${item.classification.replace(/_/g, ' ')}] ${item.title} — ${item.explanation}`
    );
    h.addBulletList(scopeLines);
  }

  // 09 Final Project Checklist
  h.addSectionHeading('09', 'Final Project Checklist');
  for (const item of checklist) {
    const marker = item.done ? '[✓]' : '[ ]';
    h.addParagraph(`${marker}  ${item.label} — ${item.detail}`, {
      fontSize: 9.3,
      color: item.done ? GREEN : TEXT,
      spaceAfter: 2,
    });
  }

  h.addFooters();

  const filename = `briefready-project-brief-${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
  return filename;
}

/**
 * Opens a clean Unicode-safe printable HTML view so Tamil/Hindi/mixed scripts
 * can be saved as PDF natively via the browser print dialog with zero garbled glyphs.
 */
export function openPrintableBriefView({
  analysis,
  brief,
  requirements = [],
  questions = [],
  manualDeadline = '',
  baselineScope = null,
  scopeResult = null,
}) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    throw new Error('Pop-up blocked. Please allow pop-ups for this site to print or save as PDF.');
  }

  const deadlineInfo = analyzeDeadline({
    originalRequest: analysis.originalRequest,
    requirements,
    brief,
    manualDeadline,
  });

  const checklist = buildExportChecklist({
    brief,
    requirements,
    deadlineInfo,
    baselineScope,
    scopeResult,
  });

  const mdPreview = formatBriefAsMarkdown(brief, { summary: analysis.summary });
  const renderList = (items) =>
    (Array.isArray(items) && items.length > 0 ? items : ['To be confirmed'])
      .map((i) => `<li>${escapeHtml(i)}</li>`)
      .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>BRIEFREADY — Project Brief</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "Nirmala UI", "Noto Sans Tamil", "Noto Sans Devanagari", sans-serif; color: #0f172a; line-height: 1.5; margin: 0; padding: 24px; }
    .banner { background: #0f2744; color: #fff; padding: 18px 22px; border-radius: 6px; margin-bottom: 18px; }
    .banner small { color: #bfdbfe; letter-spacing: 0.08em; font-weight: 700; text-transform: uppercase; }
    .banner h1 { margin: 4px 0; font-size: 22px; }
    .banner p { margin: 0; font-size: 12px; color: #e2e8f0; }
    h2 { color: #0f2744; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin-top: 20px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; page-break-after: avoid; }
    .item { border-left: 3px solid #cbd5e1; padding: 6px 10px; margin-bottom: 8px; page-break-inside: avoid; }
    .item.CONFIRMED { border-left-color: #16a34a; background: #f0fdf4; }
    .item.UNCLEAR { border-left-color: #d97706; background: #fffbeb; }
    .item.MISSING { border-left-color: #dc2626; background: #fef2f2; }
    .quote { font-size: 12px; color: #475569; font-style: italic; margin-top: 3px; }
    ul { margin: 6px 0; padding-left: 20px; }
    .no-print { margin-bottom: 16px; }
    @media print { .no-print { display: none; } body { padding: 0; } }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()" style="background:#0f2744;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer;">Print / Save as PDF</button>
  </div>
  <div class="banner">
    <small>BRIEFREADY</small>
    <h1>Project Brief Document</h1>
    <p>Generated ${escapeHtml(new Date().toLocaleDateString())} · Baseline: ${baselineScope ? 'Approved' : 'Draft'}</p>
  </div>
  ${BRIEF_FIELDS.map((f) => {
    const val = brief[f.key];
    return `<h2>${escapeHtml(f.label)}</h2>${
      f.isList ? `<ul>${renderList(val)}</ul>` : `<p>${escapeHtml(briefValueToText(val, false))}</p>`
    }`;
  }).join('')}
  <h2>Requirements Breakdown</h2>
  ${requirements.map((r) => `<div class="item ${escapeHtml(r.status)}"><strong>[${escapeHtml(r.status)}] ${escapeHtml(r.title)}</strong><div>${escapeHtml(r.explanation)}</div>${r.quoteVerified && r.sourceQuote ? `<div class="quote">“${escapeHtml(r.sourceQuote)}”</div>` : ''}</div>`).join('')}
  <h2>Clarification Questions</h2>
  <ol>${questions.map((q) => `<li><strong>[${escapeHtml(q.priority)}]</strong> ${escapeHtml(q.question)}</li>`).join('')}</ol>
  <h2>Deadline Status</h2>
  <p><strong>${escapeHtml(deadlineInfo.statusLabel)}:</strong> ${escapeHtml(deadlineInfo.reason)}</p>
  <h2>Final Project Checklist</h2>
  <ul>${checklist.map((c) => `<li>${c.done ? '☑' : '☐'} ${escapeHtml(c.label)} — ${escapeHtml(c.detail)}</li>`).join('')}</ul>
  <script type="text/plain" id="md-data">${escapeHtml(mdPreview)}</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}
