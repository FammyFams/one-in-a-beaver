// Turns answers and guesses into comparable keys, and matches a guess against an answer bank.
// Both sides go through the same steps, so "St. Johns Bridge", "saint johns" and "St Johns"
// all end up as the same key.

const SYNONYMS: Record<string, string> = {
  st: 'saint',
  mt: 'mount',
  mtn: 'mountain',
  ft: 'fort',
};

export function tokens(input: string): string[] {
  return input
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’‘`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((t) => SYNONYMS[t] ?? t);
}

/**
 * The comparison key for an answer or guess. Drops a leading "the" and any of the
 * prompt's strip words ("bridge", "street"...), unless that would leave nothing.
 */
export function keyOf(input: string, strip: readonly string[] = []): string {
  let t = tokens(input);
  if (t.length > 1 && t[0] === 'the') t = t.slice(1);
  if (strip.length > 0) {
    const drop = new Set(strip.flatMap((w) => tokens(w)));
    const kept = t.filter((x) => !drop.has(x));
    if (kept.length > 0) t = kept;
  }
  return t.join(' ');
}

const compact = (key: string) => key.replace(/ /g, '');

/** Optimal string alignment distance (Damerau-Levenshtein with adjacent swaps). Stops early past `max`. */
export function editDistance(a: string, b: string, max = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows = a.length + 1;
  const cols = b.length + 1;
  let prevPrev: number[] = new Array(cols).fill(0);
  let prev: number[] = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    const cur: number[] = new Array(cols).fill(0);
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, prevPrev[j - 2]! + 1);
      }
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    prevPrev = prev;
    prev = cur;
  }
  return prev[cols - 1]!;
}

/** How many typos a guess of this length may have. */
export function typoAllowance(compactLength: number): number {
  if (compactLength >= 9) return 2;
  if (compactLength >= 4) return 1;
  return 0;
}

export interface IndexedAnswer {
  name: string;
  aliases: readonly string[];
}

export interface MatchIndex {
  strip: readonly string[];
  /** compact key -> answer position */
  exact: Map<string, number>;
  /** Every compact key, for typo matching. */
  entries: { key: string; index: number }[];
  /** Keys claimed by more than one answer (the content check reports these). */
  conflicts: { key: string; indexes: number[] }[];
}

export function buildIndex(answers: readonly IndexedAnswer[], strip: readonly string[] = []): MatchIndex {
  const exact = new Map<string, number>();
  const conflicts = new Map<string, Set<number>>();
  answers.forEach((answer, index) => {
    for (const form of [answer.name, ...answer.aliases]) {
      for (const key of new Set([keyOf(form, strip), keyOf(form)])) {
        const k = compact(key);
        if (!k) continue;
        const owner = exact.get(k);
        if (owner === undefined) exact.set(k, index);
        else if (owner !== index) {
          const set = conflicts.get(k) ?? new Set([owner]);
          set.add(index);
          conflicts.set(k, set);
        }
      }
    }
  });
  return {
    strip,
    exact,
    entries: [...exact].map(([key, index]) => ({ key, index })),
    conflicts: [...conflicts].map(([key, set]) => ({ key, indexes: [...set] })),
  };
}

export type MatchResult = { kind: 'match'; index: number; typo: boolean } | { kind: 'none' };

export function matchGuess(index: MatchIndex, guess: string): MatchResult {
  const forms = [...new Set([keyOf(guess, index.strip), keyOf(guess)].map(compact))].filter(Boolean);
  if (forms.length === 0) return { kind: 'none' };

  for (const f of forms) {
    const hit = index.exact.get(f);
    if (hit !== undefined) return { kind: 'match', index: hit, typo: false };
  }

  // Typo pass: the closest key wins, but only if exactly one answer is that close.
  let best = Infinity;
  let winners = new Set<number>();
  for (const f of forms) {
    const allowed = typoAllowance(f.length);
    if (allowed === 0) continue;
    for (const entry of index.entries) {
      if (typoAllowance(entry.key.length) === 0) continue;
      const d = editDistance(f, entry.key, allowed);
      if (d > allowed) continue;
      if (d < best) {
        best = d;
        winners = new Set([entry.index]);
      } else if (d === best) {
        winners.add(entry.index);
      }
    }
  }
  if (winners.size === 1) return { kind: 'match', index: [...winners][0]!, typo: true };
  return { kind: 'none' };
}
