// Fills content/schedule.json with upcoming days.
//   npm run plan                 fill missing days from today through 60 days ahead
//   npm run plan -- --days 90    plan further ahead
//   npm run plan -- --replan     redo every day after today (use after adding banks)
// Today and earlier are never changed, so the archive stays accurate.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadContent } from '../src/lib/content.ts';
import { addDays, gameDate } from '../src/lib/dates.ts';
import { planDays, type ScheduleFile } from '../src/lib/schedule.ts';

const args = process.argv.slice(2);
const daysArg = args.indexOf('--days');
const ahead = daysArg >= 0 ? Number(args[daysArg + 1]) : 60;
const replan = args.includes('--replan');
if (!Number.isInteger(ahead) || ahead < 1 || ahead > 730) {
  console.error('--days must be a whole number from 1 to 730.');
  process.exit(1);
}

const content = loadContent();
const errors = content.problems.filter((p) => p.level === 'error');
if (errors.length) {
  console.error('Fix content errors first (npm run validate).');
  process.exit(1);
}

const path = join(process.cwd(), 'content', 'schedule.json');
const current = JSON.parse(readFileSync(path, 'utf8')) as ScheduleFile;
const today = gameDate();
// --replan starts tomorrow so today's game (which people may be playing) never changes.
const from = replan ? addDays(today, 1) : today;
const next = planDays(current, content.readyIds, from, addDays(today, ahead), replan);

writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`);
const added = Object.keys(next.days).length - Object.keys(current.days).length;
console.log(`Planned through ${addDays(today, ahead)}${replan ? ' (replanned after today)' : ''}. ${added >= 0 ? added : 0} new day(s).`);
