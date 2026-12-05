import { PROMPTS_PER_DAY } from './config.ts';
import { addDays, daysBetween, isIsoDate } from './dates.ts';
import { hashString, seededShuffle } from './random.ts';
import type { Problem } from './bank.ts';

/**
 * content/schedule.json: which banks each day uses.
 * Days listed in "days" are fixed (past days must never change, so the archive stays true).
 * Days after the last listed one fall back to a rotation, so the site never runs dry.
 * `npm run plan` fills in upcoming days.
 */
export interface ScheduleFile {
  launch: string;
  days: Record<string, string[]>;
}

export function validateSchedule(raw: unknown, readyIds: ReadonlySet<string>): { schedule: ScheduleFile | null; problems: Problem[] } {
  const problems: Problem[] = [];
  const where = 'content/schedule.json';
  const err = (message: string) => problems.push({ level: 'error', where, message });
  if (!raw || typeof raw !== 'object') {
    err('Not a JSON object.');
    return { schedule: null, problems };
  }
  const s = raw as Partial<ScheduleFile>;
  if (!isIsoDate(s.launch)) err('"launch" must be a date like 2026-12-04.');
  const days = s.days ?? {};
  if (typeof days !== 'object') err('"days" must be an object.');
  for (const [date, ids] of Object.entries(days)) {
    if (!isIsoDate(date)) err(`"${date}" is not a date.`);
    else if (isIsoDate(s.launch) && date < s.launch) err(`${date} is before the launch date.`);
    if (!Array.isArray(ids) || ids.length !== PROMPTS_PER_DAY) {
      err(`${date} must list exactly ${PROMPTS_PER_DAY} banks.`);
      continue;
    }
    if (new Set(ids).size !== ids.length) err(`${date} uses the same bank twice.`);
    for (const id of ids) if (!readyIds.has(id)) err(`${date} uses "${id}", which isn't a ready bank.`);
  }
  if (problems.length) return { schedule: null, problems };
  return { schedule: { launch: s.launch!, days }, problems };
}

/** Fallback for days the schedule doesn't list. Stable for a given set of banks. */
export function rotationFor(date: string, launch: string, readyIds: readonly string[]): string[] {
  const pool = [...readyIds].sort();
  if (pool.length < PROMPTS_PER_DAY) throw new Error(`Need at least ${PROMPTS_PER_DAY} ready banks, have ${pool.length}.`);
  const perCycle = Math.floor(pool.length / PROMPTS_PER_DAY);
  const day = daysBetween(launch, date);
  const cycle = Math.floor(day / perCycle);
  const slot = ((day % perCycle) + perCycle) % perCycle;
  return seededShuffle(pool, hashString(`cycle:${cycle}:${pool.join(',')}`)).slice(
    slot * PROMPTS_PER_DAY,
    slot * PROMPTS_PER_DAY + PROMPTS_PER_DAY,
  );
}

export function banksFor(date: string, schedule: ScheduleFile, readyIds: readonly string[]): string[] | null {
  if (date < schedule.launch) return null;
  return schedule.days[date] ?? rotationFor(date, schedule.launch, readyIds);
}

/**
 * Plans days from `from` to `until`, picking the banks that were used longest ago and
 * avoiding yesterday's banks when there are enough. Days already listed are kept unless
 * `replan` is set (and even then, days before `from` are never touched).
 */
export function planDays(
  schedule: ScheduleFile,
  readyIds: readonly string[],
  from: string,
  until: string,
  replan = false,
): ScheduleFile {
  const days: Record<string, string[]> = {};
  for (const [d, ids] of Object.entries(schedule.days)) if (d < from || !replan) days[d] = ids;

  const lastUsed = new Map<string, string>();
  for (const [d, ids] of Object.entries(days).sort(([a], [b]) => a.localeCompare(b))) {
    if (d < from) for (const id of ids) lastUsed.set(id, d);
  }

  const start = from < schedule.launch ? schedule.launch : from;
  for (let d = start; d <= until; d = addDays(d, 1)) {
    const existing = days[d];
    if (existing) {
      for (const id of existing) lastUsed.set(id, d);
      continue;
    }
    const yesterday = new Set(days[addDays(d, -1)] ?? []);
    const order = seededShuffle(readyIds, hashString(`plan:${d}`)).sort((a, b) => {
      const ua = lastUsed.get(a) ?? '';
      const ub = lastUsed.get(b) ?? '';
      return ua.localeCompare(ub);
    });
    const fresh = order.filter((id) => !yesterday.has(id));
    const picks = (fresh.length >= PROMPTS_PER_DAY ? fresh : order).slice(0, PROMPTS_PER_DAY);
    if (picks.length < PROMPTS_PER_DAY) throw new Error(`Need at least ${PROMPTS_PER_DAY} ready banks.`);
    days[d] = picks;
    for (const id of picks) lastUsed.set(id, d);
  }

  const sorted: Record<string, string[]> = {};
  for (const d of Object.keys(days).sort()) sorted[d] = days[d]!;
  return { launch: schedule.launch, days: sorted };
}
