import { PROMPTS_PER_DAY } from './config.ts';
import { isIsoDate } from './dates.ts';
import type { Bank } from './bank.ts';

/** What the browser downloads for one game day (before scrambling). */
export interface DayPayload {
  v: 1;
  date: string;
  prompts: DayPrompt[];
  /** A local sponsor shown on the results screen, if one is booked for this day. */
  sponsor?: DaySponsor;
}

export interface DaySponsor {
  name: string;
  url: string;
  message: string;
}

export interface DayPrompt {
  id: string;
  prompt: string;
  strip: string[];
  /** [name, tier, ...aliases] */
  answers: [string, number, ...string[]][];
}

export function buildDayPayload(date: string, banks: readonly Bank[], sponsor?: DaySponsor): DayPayload {
  return {
    v: 1,
    date,
    ...(sponsor ? { sponsor } : {}),
    prompts: banks.map((b) => ({
      id: b.id,
      prompt: b.prompt,
      strip: b.strip,
      answers: b.answers.map((a) => [a.name, a.tier, ...a.aliases] as [string, number, ...string[]]),
    })),
  };
}

const isStr = (v: unknown): v is string => typeof v === 'string';

/** Checks a downloaded day before the game trusts it. */
export function parseDayPayload(raw: unknown, date: string): DayPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<DayPayload>;
  if (p.v !== 1 || p.date !== date || !isIsoDate(p.date)) return null;
  if (!Array.isArray(p.prompts) || p.prompts.length !== PROMPTS_PER_DAY) return null;
  for (const q of p.prompts) {
    if (!q || !isStr(q.id) || !isStr(q.prompt) || !Array.isArray(q.strip) || !q.strip.every(isStr)) return null;
    if (!Array.isArray(q.answers) || q.answers.length === 0) return null;
    for (const a of q.answers) {
      if (!Array.isArray(a) || !isStr(a[0]) || typeof a[1] !== 'number' || a[1] < 1 || a[1] > 5) return null;
      if (!a.slice(2).every(isStr)) return null;
    }
  }
  if (p.sponsor !== undefined) {
    const sp = p.sponsor;
    if (!sp || !isStr(sp.name) || !isStr(sp.message) || !isStr(sp.url) || !sp.url.startsWith("https://")) return null;
  }
  return p as DayPayload;
}

export function answersOf(prompt: DayPrompt): { name: string; tier: number; aliases: string[] }[] {
  return prompt.answers.map(([name, tier, ...aliases]) => ({ name, tier, aliases }));
}
