// Turns the Google Sheet into content/prompts/*.json.
//
// Sheet layout (two tabs):
//   Prompts: id | prompt | strip | status | note
//            strip = words to ignore, separated by commas ("bridge, crossing")
//            status = ready or draft (blank means draft)
//   Answers: prompt_id | tier | answer | aliases
//            tier = Tourist, Transplant, Local, Old-Timer, One in a Beaver (or 1-5)
//            aliases = other accepted spellings, separated by |
//
// In Google Sheets: File > Share > Publish to web > pick each tab > CSV, then:
//   SHEET_PROMPTS_CSV=<url> SHEET_ANSWERS_CSV=<url> npm run import-sheet
// Or pass downloaded files: npm run import-sheet -- prompts.csv answers.csv
// Only banks listed in the sheet are written; other files are left alone.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseBank, type BankFile } from '../src/lib/bank.ts';
import { TIERS, TIER_IDS } from '../src/lib/tiers.ts';

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim()));
}

function toObjects(rows: string[][]): Record<string, string>[] {
  const [header = [], ...body] = rows;
  const keys = header.map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

function tierId(value: string): (typeof TIER_IDS)[number] | null {
  const v = value.trim().toLowerCase();
  const byNumber = TIERS[Number(v) - 1];
  if (byNumber) return byNumber.id;
  const found = TIERS.find((t) => t.id === v || t.name.toLowerCase() === v || t.name.toLowerCase().replace(/[^a-z]/g, '') === v.replace(/[^a-z]/g, ''));
  return found?.id ?? null;
}

async function readSource(source: string): Promise<string> {
  if (/^https?:/i.test(source)) {
    const url = new URL(source);
    if (url.protocol !== 'https:' || url.hostname !== 'docs.google.com') {
      throw new Error(`Only https://docs.google.com URLs are fetched (got ${url.hostname}).`);
    }
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`Couldn't download ${url.pathname}: HTTP ${res.status}`);
    return res.text();
  }
  return readFileSync(source, 'utf8');
}

async function main() {
  const [argPrompts, argAnswers] = process.argv.slice(2);
  const promptsSrc = argPrompts ?? process.env.SHEET_PROMPTS_CSV;
  const answersSrc = argAnswers ?? process.env.SHEET_ANSWERS_CSV;
  if (!promptsSrc || !answersSrc) {
    console.error('Give the Prompts and Answers CSVs: set SHEET_PROMPTS_CSV and SHEET_ANSWERS_CSV, or pass two file paths.');
    process.exit(1);
  }

  const prompts = toObjects(parseCsv(await readSource(promptsSrc)));
  const answers = toObjects(parseCsv(await readSource(answersSrc)));
  const banks = new Map<string, BankFile>();

  for (const p of prompts) {
    if (!p.id) continue;
    banks.set(p.id, {
      id: p.id,
      prompt: p.prompt ?? '',
      status: p.status?.toLowerCase() === 'ready' ? 'ready' : 'draft',
      strip: (p.strip ?? '').split(',').map((s) => s.trim()).filter(Boolean),
      ...(p.note ? { note: p.note } : {}),
      tiers: {},
    });
  }

  let failed = false;
  answers.forEach((a, i) => {
    const row = i + 2;
    const bank = banks.get(a.prompt_id ?? '');
    const tier = tierId(a.tier ?? '');
    if (!bank) {
      console.error(`Answers row ${row}: prompt_id "${a.prompt_id}" isn't in the Prompts tab.`);
      failed = true;
      return;
    }
    if (!tier) {
      console.error(`Answers row ${row}: unknown tier "${a.tier}".`);
      failed = true;
      return;
    }
    if (!a.answer) return;
    const line = [a.answer, ...(a.aliases ?? '').split('|').map((s) => s.trim()).filter(Boolean)].join(' | ');
    (bank.tiers[tier] ??= []).push(line);
  });

  for (const bank of banks.values()) {
    const { problems } = parseBank(bank, `sheet: ${bank.id}`);
    for (const p of problems) {
      console[p.level === 'error' ? 'error' : 'warn'](`${p.level}  ${p.where}: ${p.message}`);
      if (p.level === 'error') failed = true;
    }
  }
  if (failed) {
    console.error('Nothing written. Fix the sheet and run again.');
    process.exit(1);
  }

  for (const bank of banks.values()) {
    writeFileSync(join(process.cwd(), 'content', 'prompts', `${bank.id}.json`), `${JSON.stringify(bank, null, 2)}\n`);
  }
  console.log(`Wrote ${banks.size} bank(s). Run "npm run validate", then "npm run plan".`);
}

// Only run when called as a script (tests import parseCsv without running it).
if (/import-sheet\.ts$/.test(process.argv[1] ?? '')) {
  main().catch((e: Error) => {
    console.error(e.message);
    process.exit(1);
  });
}
