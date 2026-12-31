/**
 * Exact source quote verification module.
 * Ensures every displayed and highlighted quotation actually appears verbatim
 * inside the source client message. Never invents or approximates quotes.
 */

function isMeaningfulQuote(quote) {
  if (typeof quote !== 'string') return false;
  const trimmed = quote.trim();
  if (trimmed.length < 2) return false;
  // Reject punctuation-only or whitespace-only quotes
  return /[\p{L}\p{N}]/u.test(trimmed);
}

/**
 * Finds all non-overlapping exact occurrences of `quote` inside `sourceText`.
 * Tries exact case-sensitive match first; if not found, checks case-insensitive
 * exact character match and returns the exact original slice from `sourceText`.
 */
export function findExactQuoteSpans(sourceText, quote) {
  if (typeof sourceText !== 'string' || !isMeaningfulQuote(quote)) {
    return { verified: false, exactQuote: null, spans: [] };
  }

  const trimmed = quote.trim();
  const spans = [];

  // Pass 1: exact case-sensitive match
  let searchFrom = 0;
  while (searchFrom < sourceText.length) {
    const idx = sourceText.indexOf(trimmed, searchFrom);
    if (idx === -1) break;
    spans.push({
      start: idx,
      end: idx + trimmed.length,
      text: sourceText.slice(idx, idx + trimmed.length),
    });
    searchFrom = idx + trimmed.length;
  }

  if (spans.length > 0) {
    return {
      verified: true,
      exactQuote: spans[0].text,
      spans,
    };
  }

  // Pass 2: case-insensitive exact character match (returns exact slice from sourceText)
  // Guard length equality to guarantee index alignment on Unicode characters
  const lowerSource = sourceText.toLowerCase();
  const lowerQuote = trimmed.toLowerCase();
  if (lowerSource.length === sourceText.length && lowerQuote.length === trimmed.length) {
    searchFrom = 0;
    while (searchFrom < lowerSource.length) {
      const idx = lowerSource.indexOf(lowerQuote, searchFrom);
      if (idx === -1) break;
      spans.push({
        start: idx,
        end: idx + lowerQuote.length,
        text: sourceText.slice(idx, idx + lowerQuote.length),
      });
      searchFrom = idx + lowerQuote.length;
    }

    if (spans.length > 0) {
      return {
        verified: true,
        exactQuote: spans[0].text,
        spans,
      };
    }
  }

  return { verified: false, exactQuote: null, spans: [] };
}

/**
 * Verifies every requirement's source quotation(s) against the original client message.
 * - MISSING items NEVER retain quotations.
 * - CONFIRMED and UNCLEAR items only retain verbatim verified quotations.
 */
export function verifyRequirementsQuotes(requirements, originalRequest) {
  return requirements.map((req) => {
    if (req.status === 'MISSING') {
      return {
        ...req,
        sourceQuote: null,
        sourceQuotes: [],
        verifiedSpans: [],
        quoteVerified: false,
        quoteStatus: 'not_applicable',
        quoteWarning: null,
      };
    }

    const candidates = [];
    if (typeof req.sourceQuote === 'string' && req.sourceQuote.trim()) {
      candidates.push(req.sourceQuote);
    }
    if (Array.isArray(req.sourceQuotes)) {
      for (const q of req.sourceQuotes) {
        if (typeof q === 'string' && q.trim()) {
          candidates.push(q);
        }
      }
    }

    const verifiedQuotes = [];
    const verifiedSpans = [];
    const seenTexts = new Set();
    const seenSpanKeys = new Set();
    let hadUnverifiedCandidate = false;

    for (const candidate of candidates) {
      const match = findExactQuoteSpans(originalRequest, candidate);
      if (match.verified && match.exactQuote) {
        if (!seenTexts.has(match.exactQuote)) {
          seenTexts.add(match.exactQuote);
          verifiedQuotes.push(match.exactQuote);
        }
        // Only record the first matching span per unique phrase to keep highlights focused
        const primarySpan = match.spans[0];
        const spanKey = `${primarySpan.start}:${primarySpan.end}`;
        if (!seenSpanKeys.has(spanKey)) {
          seenSpanKeys.add(spanKey);
          verifiedSpans.push(primarySpan);
        }
      } else {
        hadUnverifiedCandidate = true;
      }
    }

    if (verifiedQuotes.length === 0) {
      return {
        ...req,
        sourceQuote: null,
        sourceQuotes: [],
        verifiedSpans: [],
        quoteVerified: false,
        quoteStatus: 'unverified',
        quoteWarning:
          candidates.length > 0
            ? 'The cited phrase did not match the original message verbatim and was removed.'
            : 'No exact quotation was provided from the original message.',
      };
    }

    return {
      ...req,
      sourceQuote: verifiedQuotes[0],
      sourceQuotes: verifiedQuotes,
      verifiedSpans: verifiedSpans.sort((a, b) => a.start - b.start),
      quoteVerified: true,
      quoteStatus: 'verified',
      quoteWarning: hadUnverifiedCandidate
        ? 'One additional quote did not match verbatim and was excluded.'
        : null,
    };
  });
}

/**
 * Verifies quotes inside Reply-to-Update proposed changes.
 * - `replyQuote` must match verbatim inside `clientReply`.
 * - `previousQuote` must match verbatim inside `originalRequest`.
 */
export function verifyProposedChangesQuotes(proposedChanges, clientReply, originalRequest) {
  return proposedChanges.map((change) => {
    const replyMatch = findExactQuoteSpans(clientReply, change.replyQuote);
    const previousMatch = findExactQuoteSpans(originalRequest, change.previousQuote);

    return {
      ...change,
      replyQuote: replyMatch.verified ? replyMatch.exactQuote : null,
      replyQuoteVerified: replyMatch.verified,
      replyQuoteSpans: replyMatch.verified ? [replyMatch.spans[0]] : [],
      previousQuote: previousMatch.verified ? previousMatch.exactQuote : null,
      previousQuoteVerified: previousMatch.verified,
    };
  });
}

/**
 * Verifies quotes inside Scope Creep Detector items verbatim against `newRequest`.
 */
export function verifyScopeItemsQuotes(items, removedFromScope, newRequest) {
  const verifiedItems = items.map((item) => {
    const match = findExactQuoteSpans(newRequest, item.sourceQuote);
    return {
      ...item,
      sourceQuote: match.verified ? match.exactQuote : null,
      quoteVerified: match.verified,
      quoteWarning:
        item.sourceQuote && !match.verified
          ? 'The cited phrase did not match the new request verbatim and was removed.'
          : null,
    };
  });

  const verifiedRemoved = removedFromScope.map((entry) => {
    const match = findExactQuoteSpans(newRequest, entry.sourceQuote);
    return {
      ...entry,
      sourceQuote: match.verified ? match.exactQuote : null,
      quoteVerified: match.verified,
    };
  });

  return { items: verifiedItems, removedFromScope: verifiedRemoved };
}
