/**
 * Splits `sourceText` into safe plain-text and highlighted segments
 * using ONLY verified character spans from the backend.
 * Never constructs raw HTML strings.
 */
export function buildHighlightSegments(sourceText, verifiedSpans = []) {
  if (typeof sourceText !== 'string' || sourceText.length === 0) {
    return [];
  }

  if (!Array.isArray(verifiedSpans) || verifiedSpans.length === 0) {
    return [{ type: 'text', text: sourceText, key: 't-0' }];
  }

  // Filter strictly valid bounds and sort ascending
  const validSpans = verifiedSpans
    .filter(
      (s) =>
        s &&
        Number.isInteger(s.start) &&
        Number.isInteger(s.end) &&
        s.start >= 0 &&
        s.end > s.start &&
        s.end <= sourceText.length
    )
    .sort((a, b) => a.start - b.start || a.end - b.end);

  if (validSpans.length === 0) {
    return [{ type: 'text', text: sourceText, key: 't-0' }];
  }

  // Merge overlapping spans so slices never duplicate characters
  const merged = [];
  for (const span of validSpans) {
    const prev = merged[merged.length - 1];
    if (!prev || span.start > prev.end) {
      merged.push({ start: span.start, end: span.end });
    } else if (span.end > prev.end) {
      prev.end = span.end;
    }
  }

  const segments = [];
  let cursor = 0;

  merged.forEach((span, idx) => {
    if (span.start > cursor) {
      segments.push({
        type: 'text',
        text: sourceText.slice(cursor, span.start),
        key: `t-${cursor}`,
      });
    }
    segments.push({
      type: 'mark',
      text: sourceText.slice(span.start, span.end),
      spanIndex: idx,
      key: `m-${span.start}-${span.end}`,
    });
    cursor = span.end;
  });

  if (cursor < sourceText.length) {
    segments.push({
      type: 'text',
      text: sourceText.slice(cursor),
      key: `t-${cursor}`,
    });
  }

  return segments;
}
