export interface FuzzyMatch {
  score: number;
  /** Indices in the original text that matched, for highlighting. */
  indices: number[];
}

const isBoundary = (text: string, i: number) => {
  if (i === 0) return true;
  const prev = text[i - 1]!;
  const cur = text[i]!;
  return /[\s\-_/.:]/.test(prev) || (prev === prev.toLowerCase() && cur !== cur.toLowerCase());
};

/**
 * Subsequence fuzzy match with bonuses for contiguous runs, word starts and prefixes.
 * Returns null when not every query character appears in order.
 */
export function fuzzyMatch(query: string, text: string): FuzzyMatch | null {
  const q = query.trim().toLowerCase();
  if (!q) return { score: 0, indices: [] };
  const lower = text.toLowerCase();

  // Prefer a contiguous substring match when there is one.
  const direct = lower.indexOf(q);
  if (direct !== -1) {
    const indices = Array.from({ length: q.length }, (_, k) => direct + k);
    const score =
      100 + q.length * 6 - direct + (isBoundary(text, direct) ? 30 : 0) + (direct === 0 ? 20 : 0);
    return { score, indices };
  }

  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prevMatch = -2;
  for (const ch of q) {
    if (ch === ' ') continue;
    let found = -1;
    while (ti < lower.length) {
      if (lower[ti] === ch) {
        found = ti;
        ti++;
        break;
      }
      ti++;
    }
    if (found === -1) return null;
    indices.push(found);
    score += 4;
    if (found === prevMatch + 1) score += 8;
    if (isBoundary(text, found)) score += 10;
    prevMatch = found;
  }
  const spread = indices[indices.length - 1]! - indices[0]!;
  score -= Math.min(30, spread);
  return { score, indices };
}

/** Split text into highlighted / plain segments for rendering. */
export function highlightSegments(
  text: string,
  indices: number[],
): Array<{ text: string; match: boolean }> {
  if (!indices.length) return [{ text, match: false }];
  const set = new Set(indices);
  const segments: Array<{ text: string; match: boolean }> = [];
  let current = '';
  let currentMatch = set.has(0);
  for (let i = 0; i < text.length; i++) {
    const m = set.has(i);
    if (m !== currentMatch && current) {
      segments.push({ text: current, match: currentMatch });
      current = '';
    }
    currentMatch = m;
    current += text[i];
  }
  if (current) segments.push({ text: current, match: currentMatch });
  return segments;
}
