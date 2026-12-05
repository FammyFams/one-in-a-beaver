// Build-time only (Node): reads content/ and checks it. Never imported by browser code.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseBank, type Bank, type Problem } from './bank.ts';
import { banksFor, validateSchedule, type ScheduleFile } from './schedule.ts';
import { addDays, dateRange, gameDate, isIsoDate } from './dates.ts';

export interface Sponsor {
  name: string;
  url: string;
  message: string;
}

export interface Content {
  banks: Map<string, Bank>;
  readyIds: string[];
  schedule: ScheduleFile;
  sponsors: Record<string, Sponsor>;
  problems: Problem[];
}

/** Day files are built this many days ahead, in case a daily rebuild is missed. */
export const DAYS_AHEAD = 120;

function readJson(path: string, problems: Problem[]): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    problems.push({ level: 'error', where: path, message: `Can't read JSON: ${(e as Error).message}` });
    return null;
  }
}

function parseSponsors(raw: unknown, problems: Problem[]): Record<string, Sponsor> {
  const where = 'content/sponsors.json';
  const out: Record<string, Sponsor> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [date, s] of Object.entries(raw as Record<string, unknown>)) {
    if (date.startsWith('_')) continue; // "_example" and notes
    const o = (s ?? {}) as Record<string, unknown>;
    let ok = isIsoDate(date) && typeof o.name === 'string' && typeof o.url === 'string' && typeof o.message === 'string';
    if (ok) {
      try {
        ok = new URL(o.url as string).protocol === 'https:';
      } catch {
        ok = false;
      }
    }
    if (!ok) problems.push({ level: 'error', where, message: `${date}: needs a date key and "name", "message" and an https "url".` });
    else out[date] = { name: o.name as string, url: o.url as string, message: o.message as string };
  }
  return out;
}

export function loadContent(root: string = process.cwd()): Content {
  const problems: Problem[] = [];
  const dir = join(root, 'content', 'prompts');
  const banks = new Map<string, Bank>();
  const prompts = new Map<string, string>();

  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const where = `content/prompts/${file}`;
    const raw = readJson(join(dir, file), problems);
    if (raw === null) continue;
    const { bank, problems: found } = parseBank(raw, where);
    problems.push(...found);
    if (!bank) continue;
    if (`${bank.id}.json` !== file) {
      problems.push({ level: 'error', where, message: `The id "${bank.id}" must match the file name.` });
      continue;
    }
    const sameText = prompts.get(bank.prompt.toLowerCase());
    if (sameText) problems.push({ level: 'warning', where, message: `Same prompt text as ${sameText}.` });
    prompts.set(bank.prompt.toLowerCase(), bank.id);
    banks.set(bank.id, bank);
  }

  const readyIds = [...banks.values()].filter((b) => b.status === 'ready').map((b) => b.id);
  const { schedule, problems: scheduleProblems } = validateSchedule(
    readJson(join(root, 'content', 'schedule.json'), problems),
    new Set(readyIds),
  );
  problems.push(...scheduleProblems);

  const sponsorsPath = join(root, 'content', 'sponsors.json');
  const sponsors = existsSync(sponsorsPath) ? parseSponsors(readJson(sponsorsPath, problems), problems) : {};

  return { banks, readyIds, schedule: schedule ?? { launch: '9999-12-31', days: {} }, sponsors, problems };
}

let cached: Content | null = null;

/** For Astro pages: loads once and stops the build on content errors. */
export function getContent(): Content {
  if (cached) return cached;
  const content = loadContent();
  const errors = content.problems.filter((p) => p.level === 'error');
  if (errors.length) {
    throw new Error(`Content errors (run npm run validate):\n${errors.map((e) => `${e.where}: ${e.message}`).join('\n')}`);
  }
  cached = content;
  return content;
}

export function banksForDate(content: Content, date: string): Bank[] | null {
  const ids = banksFor(date, content.schedule, content.readyIds);
  return ids ? ids.map((id) => content.banks.get(id)!) : null;
}

/** Dates that get a day file: launch through DAYS_AHEAD days from the build date. */
export function playableDates(content: Content, today: string = gameDate()): string[] {
  const end = addDays(today, DAYS_AHEAD);
  return content.schedule.launch > end ? [] : dateRange(content.schedule.launch, end);
}

/** Dates shown in the archive: launch through yesterday (today's answers stay hidden). */
export function archiveDates(content: Content, today: string = gameDate()): string[] {
  const end = addDays(today, -1);
  return content.schedule.launch > end ? [] : dateRange(content.schedule.launch, end).reverse();
}
