import { BRIEF_FIELDS } from './briefExport.js';

function normalizeItem(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function isPlaceholder(value) {
  const norm = normalizeItem(value);
  return !norm || norm === 'to be confirmed' || norm === 'none identified';
}

function filterRealItems(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => String(item || '').trim())
    .filter((item) => !isPlaceholder(item));
}

function diffListField(beforeRaw, afterRaw) {
  const beforeItems = filterRealItems(beforeRaw);
  const afterItems = filterRealItems(afterRaw);

  const beforeMap = new Map(beforeItems.map((item) => [normalizeItem(item), item]));
  const afterMap = new Map(afterItems.map((item) => [normalizeItem(item), item]));

  const added = [];
  const removed = [];
  const unchanged = [];

  for (const [key, label] of afterMap.entries()) {
    if (beforeMap.has(key)) {
      unchanged.push(label);
    } else {
      added.push(label);
    }
  }

  for (const [key, label] of beforeMap.entries()) {
    if (!afterMap.has(key)) {
      removed.push(label);
    }
  }

  let status = 'unchanged';
  if (added.length > 0 && removed.length === 0 && beforeItems.length === 0) {
    status = 'added';
  } else if (removed.length > 0 && added.length === 0 && afterItems.length === 0) {
    status = 'removed';
  } else if (added.length > 0 || removed.length > 0) {
    status = 'modified';
  }

  return {
    isList: true,
    status,
    beforeDisplay: beforeItems.length > 0 ? beforeItems : ['To be confirmed'],
    afterDisplay: afterItems.length > 0 ? afterItems : ['To be confirmed'],
    added,
    removed,
    unchanged,
  };
}

function diffStringField(beforeRaw, afterRaw) {
  const beforeText = typeof beforeRaw === 'string' && beforeRaw.trim() ? beforeRaw.trim() : 'To be confirmed';
  const afterText = typeof afterRaw === 'string' && afterRaw.trim() ? afterRaw.trim() : 'To be confirmed';

  const beforeIsEmpty = isPlaceholder(beforeText);
  const afterIsEmpty = isPlaceholder(afterText);

  let status = 'unchanged';
  if (normalizeItem(beforeText) !== normalizeItem(afterText)) {
    if (beforeIsEmpty && !afterIsEmpty) {
      status = 'added';
    } else if (!beforeIsEmpty && afterIsEmpty) {
      status = 'removed';
    } else {
      status = 'modified';
    }
  }

  return {
    isList: false,
    status,
    beforeDisplay: beforeText,
    afterDisplay: afterText,
    added: status === 'added' ? [afterText] : [],
    removed: status === 'removed' ? [beforeText] : [],
    unchanged: status === 'unchanged' && !afterIsEmpty ? [afterText] : [],
  };
}

/**
 * Compares two project briefs deterministically without AI guesswork.
 * Returns section-by-section diffs and aggregate counts for Added, Removed,
 * Modified, and Unchanged items/sections.
 */
export function compareBriefVersions(beforeBrief = {}, afterBrief = {}) {
  const sections = BRIEF_FIELDS.map((field) => {
    const diff = field.isList
      ? diffListField(beforeBrief?.[field.key], afterBrief?.[field.key])
      : diffStringField(beforeBrief?.[field.key], afterBrief?.[field.key]);

    return {
      key: field.key,
      label: field.label,
      ...diff,
    };
  });

  // Aggregate unique requirement-level counts across Deliverables & Features + changed sections
  const addedItems = [];
  const removedItems = [];
  const unchangedItems = [];
  const modifiedSections = [];

  sections.forEach((sec) => {
    if (sec.key === 'pendingConfirmations') return;
    if (sec.status === 'modified') modifiedSections.push(sec.label);
    if (sec.isList) {
      sec.added.forEach((item) => addedItems.push(`${sec.label}: ${item}`));
      sec.removed.forEach((item) => removedItems.push(`${sec.label}: ${item}`));
      sec.unchanged.forEach((item) => unchangedItems.push(`${sec.label}: ${item}`));
    } else if (sec.status === 'added') {
      addedItems.push(`${sec.label}: ${sec.afterDisplay}`);
    } else if (sec.status === 'removed') {
      removedItems.push(`${sec.label}: ${sec.beforeDisplay}`);
    } else if (sec.status === 'unchanged' && !isPlaceholder(sec.afterDisplay)) {
      unchangedItems.push(`${sec.label}: ${sec.afterDisplay}`);
    }
  });

  return {
    sections,
    counts: {
      added: addedItems.length,
      removed: removedItems.length,
      modified: modifiedSections.length,
      unchanged: unchangedItems.length,
      changedSections: sections.filter((s) => s.status !== 'unchanged').length,
    },
    highlights: {
      added: addedItems,
      removed: removedItems,
      modified: modifiedSections,
      unchanged: unchangedItems,
    },
  };
}
