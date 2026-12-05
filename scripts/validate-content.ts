// Checks every answer bank, the schedule and sponsors. Run: npm run validate
// Fails (exit 1) on errors; prints warnings.
import { loadContent } from '../src/lib/content.ts';
import { gameDate } from '../src/lib/dates.ts';

const content = loadContent();
const errors = content.problems.filter((p) => p.level === 'error');
const warnings = content.problems.filter((p) => p.level === 'warning');

for (const w of warnings) console.warn(`warning  ${w.where}: ${w.message}`);
for (const e of errors) console.error(`ERROR    ${e.where}: ${e.message}`);

const today = gameDate();
const planned = Object.keys(content.schedule.days).filter((d) => d >= today).length;
const drafts = [...content.banks.values()].filter((b) => b.status === 'draft').map((b) => b.id);
const answers = [...content.banks.values()].reduce((n, b) => n + b.answers.length, 0);

console.log(
  `\n${content.banks.size} banks (${content.readyIds.length} ready${drafts.length ? `, draft: ${drafts.join(', ')}` : ''}), ${answers} answers.`,
);
console.log(`Schedule: launch ${content.schedule.launch}, ${planned} day(s) planned from today (${today}).`);
if (planned < 14) {
  console.warn(`warning  Only ${planned} day(s) planned. Run "npm run plan"; unplanned days use the fallback rotation.`);
}

if (errors.length) {
  console.error(`\n${errors.length} error(s). Fix them before building.`);
  process.exit(1);
}
console.log('Content OK.');
