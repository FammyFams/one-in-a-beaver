import { GRACE_MS, MAX_GUESS_LENGTH, MAX_WRONG_KEPT, PROMPTS_PER_DAY, SECONDS_PER_PROMPT } from './config.ts';
import { addDays, isIsoDate } from './dates.ts';
import { tierByLevel } from './tiers.ts';

// A day's progress, saved in localStorage. Everything that decides what the
// player sees is derived from this, so reloading mid-game lands in the same place.

export type PromptResult = { s: 'ok'; guess: string; answer: string; tier: number } | { s: 'blank' };

export interface DayState {
  v: 1;
  date: string;
  /** When each prompt's timer started (ms since epoch). */
  startedAt: (number | null)[];
  results: (PromptResult | null)[];
  wrong: string[][];
  /** Whether this day has been added to the stats yet. */
  counted: boolean;
}

export interface Stats {
  v: 1;
  played: number;
  streak: number;
  maxStreak: number;
  lastDate: string | null;
  best: number;
  total: number;
}

export const PROMPT_MS = SECONDS_PER_PROMPT * 1000;

export function newDayState(date: string): DayState {
  return {
    v: 1,
    date,
    startedAt: Array(PROMPTS_PER_DAY).fill(null),
    results: Array(PROMPTS_PER_DAY).fill(null),
    wrong: Array.from({ length: PROMPTS_PER_DAY }, () => []),
    counted: false,
  };
}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isText = (v: unknown, max = 200): v is string => typeof v === 'string' && v.length <= max;

function parseResult(r: unknown): PromptResult | null | undefined {
  if (r === null) return null;
  if (!r || typeof r !== 'object') return undefined;
  const o = r as Record<string, unknown>;
  if (o.s === 'blank') return { s: 'blank' };
  if (o.s === 'ok' && isText(o.guess, MAX_GUESS_LENGTH) && isText(o.answer) && isNum(o.tier) && o.tier >= 1 && o.tier <= 5) {
    return { s: 'ok', guess: o.guess, answer: o.answer, tier: o.tier };
  }
  return undefined;
}

/** Saved data is untrusted: anything malformed starts the day fresh. */
export function parseDayState(raw: unknown, date: string): DayState | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o.v !== 1 || o.date !== date) return null;
  const { startedAt, results, wrong } = o;
  if (!Array.isArray(startedAt) || startedAt.length !== PROMPTS_PER_DAY) return null;
  if (!startedAt.every((t) => t === null || isNum(t))) return null;
  if (!Array.isArray(results) || results.length !== PROMPTS_PER_DAY) return null;
  const parsed = results.map(parseResult);
  if (parsed.some((r) => r === undefined)) return null;
  if (!Array.isArray(wrong) || wrong.length !== PROMPTS_PER_DAY) return null;
  if (!wrong.every((w) => Array.isArray(w) && w.length <= MAX_WRONG_KEPT && w.every((g) => isText(g, MAX_GUESS_LENGTH)))) return null;
  return {
    v: 1,
    date,
    startedAt: startedAt as (number | null)[],
    results: parsed as (PromptResult | null)[],
    wrong: wrong as string[][],
    counted: o.counted === true,
  };
}

export function emptyStats(): Stats {
  return { v: 1, played: 0, streak: 0, maxStreak: 0, lastDate: null, best: 0, total: 0 };
}

export function parseStats(raw: unknown): Stats {
  if (!raw || typeof raw !== 'object') return emptyStats();
  const o = raw as Record<string, unknown>;
  const n = (v: unknown) => (isNum(v) && v >= 0 ? Math.floor(v) : 0);
  if (o.v !== 1) return emptyStats();
  return {
    v: 1,
    played: n(o.played),
    streak: n(o.streak),
    maxStreak: n(o.maxStreak),
    lastDate: isIsoDate(o.lastDate) ? o.lastDate : null,
    best: n(o.best),
    total: n(o.total),
  };
}

/** The streak as of `today`: it lapses if the last finished day was before yesterday. */
export function currentStreak(stats: Stats, today: string): number {
  if (!stats.lastDate) return 0;
  return stats.lastDate === today || stats.lastDate === addDays(today, -1) ? stats.streak : 0;
}

export function recordFinishedDay(stats: Stats, date: string, score: number): Stats {
  if (stats.lastDate === date) return stats;
  const streak = stats.lastDate === addDays(date, -1) ? stats.streak + 1 : 1;
  return {
    v: 1,
    played: stats.played + 1,
    streak,
    maxStreak: Math.max(stats.maxStreak, streak),
    lastDate: date,
    best: Math.max(stats.best, score),
    total: stats.total + score,
  };
}

// ---- Derived game position ----

export type Position =
  | { phase: 'intro' }
  | { phase: 'playing'; index: number; startedAt: number }
  | { phase: 'between'; index: number }
  | { phase: 'done' };

export function positionOf(state: DayState): Position {
  const index = state.results.findIndex((r) => r === null);
  if (index === -1) return { phase: 'done' };
  const startedAt = state.startedAt[index];
  if (startedAt == null) return index === 0 ? { phase: 'intro' } : { phase: 'between', index };
  return { phase: 'playing', index, startedAt };
}

export function remainingMs(startedAt: number, now: number): number {
  // A start time in the future means the clock moved backwards; treat it as just started.
  const elapsed = Math.max(0, now - startedAt);
  return Math.max(0, PROMPT_MS - elapsed);
}

function withChange(state: DayState, change: (s: DayState) => void): DayState {
  const next: DayState = {
    ...state,
    startedAt: [...state.startedAt],
    results: [...state.results],
    wrong: state.wrong.map((w) => [...w]),
  };
  change(next);
  return next;
}

export function startPrompt(state: DayState, now: number): DayState {
  const pos = positionOf(state);
  if (pos.phase !== 'intro' && pos.phase !== 'between') return state;
  const index = pos.phase === 'intro' ? 0 : pos.index;
  return withChange(state, (s) => {
    s.startedAt[index] = now;
  });
}

/** Marks the current prompt blank if its time ran out. */
export function expire(state: DayState, now: number): DayState {
  const pos = positionOf(state);
  if (pos.phase !== 'playing') return state;
  if (now - pos.startedAt < PROMPT_MS + GRACE_MS) return state;
  return withChange(state, (s) => {
    s.results[pos.index] = { s: 'blank' };
  });
}

export function acceptAnswer(state: DayState, index: number, guess: string, answer: string, tier: number): DayState {
  return withChange(state, (s) => {
    s.results[index] = { s: 'ok', guess: guess.slice(0, MAX_GUESS_LENGTH), answer, tier };
  });
}

export function addWrongGuess(state: DayState, index: number, guess: string): DayState {
  return withChange(state, (s) => {
    const list = s.wrong[index]!;
    list.push(guess.slice(0, MAX_GUESS_LENGTH));
    if (list.length > MAX_WRONG_KEPT) list.splice(0, list.length - MAX_WRONG_KEPT);
  });
}

export function pointsOf(result: PromptResult | null): number {
  return result?.s === 'ok' ? tierByLevel(result.tier).points : 0;
}

export function scoreOf(state: DayState): number {
  return state.results.reduce((sum, r) => sum + pointsOf(r), 0);
}

/** Ring values for the log slice: tier 1-5, 0 for blank, null for not played. */
export function ringsOf(results: readonly (PromptResult | null)[]): (number | null)[] {
  return results.map((r) => (r === null ? null : r.s === 'blank' ? 0 : r.tier));
}
