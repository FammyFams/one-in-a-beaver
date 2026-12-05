import { TIER_IDS, tierById } from './tiers.ts';
import { buildIndex, editDistance, keyOf, typoAllowance } from './normalize.ts';

/**
 * An answer bank: one prompt and every answer it accepts, grouped by tier.
 * Source files live in content/prompts/<id>.json. Each answer is written as
 * "Display name | alias | alias".
 */
export interface BankFile {
  id: string;
  prompt: string;
  status?: 'ready' | 'draft';
  strip?: string[];
  note?: string;
  tiers: Partial<Record<(typeof TIER_IDS)[number], string[]>>;
}

export interface Answer {
  name: string;
  aliases: string[];
  tier: number;
}

export interface Bank {
  id: string;
  prompt: string;
  status: 'ready' | 'draft';
  strip: string[];
  answers: Answer[];
}

export interface Problem {
  level: 'error' | 'warning';
  where: string;
  message: string;
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function parseAnswerLine(line: string): { name: string; aliases: string[] } {
  const [name = '', ...aliases] = line.split('|').map((s) => s.trim());
  return { name, aliases: aliases.filter(Boolean) };
}

export function parseBank(raw: unknown, where: string): { bank: Bank | null; problems: Problem[] } {
  const problems: Problem[] = [];
  const err = (message: string) => problems.push({ level: 'error', where, message });
  const warn = (message: string) => problems.push({ level: 'warning', where, message });

  if (!raw || typeof raw !== 'object') {
    err('File is not a JSON object.');
    return { bank: null, problems };
  }
  const f = raw as Partial<BankFile>;

  if (typeof f.id !== 'string' || !ID.test(f.id)) err('"id" must be lowercase letters, numbers and dashes.');
  if (typeof f.prompt !== 'string' || f.prompt.trim().length < 5) err('"prompt" is missing or too short.');
  else if (f.prompt.length > 120) err('"prompt" is longer than 120 characters.');
  if (f.status !== undefined && f.status !== 'ready' && f.status !== 'draft') err('"status" must be "ready" or "draft".');
  if (f.strip !== undefined && (!Array.isArray(f.strip) || f.strip.some((s) => typeof s !== 'string'))) {
    err('"strip" must be a list of words.');
  }
  if (!f.tiers || typeof f.tiers !== 'object') {
    err('"tiers" is missing.');
    return { bank: null, problems };
  }

  const answers: Answer[] = [];
  for (const [tierId, lines] of Object.entries(f.tiers)) {
    const tier = tierById(tierId);
    if (!tier) {
      err(`Unknown tier "${tierId}". Use: ${TIER_IDS.join(', ')}.`);
      continue;
    }
    if (!Array.isArray(lines)) {
      err(`Tier "${tierId}" must be a list.`);
      continue;
    }
    for (const line of lines) {
      if (typeof line !== 'string') {
        err(`Tier "${tierId}" has an entry that isn't text.`);
        continue;
      }
      const { name, aliases } = parseAnswerLine(line);
      if (!name) err(`Empty answer in tier "${tierId}".`);
      else answers.push({ name, aliases, tier: tier.level });
    }
  }

  if (problems.some((p) => p.level === 'error')) return { bank: null, problems };

  const strip = f.strip ?? [];
  if (answers.length === 0) err('No answers.');
  else if (answers.length < 8) warn(`Only ${answers.length} answers. Small banks make the tiers less interesting.`);

  const index = buildIndex(answers, strip);
  for (const c of index.conflicts) {
    err(`"${c.key}" matches more than one answer: ${c.indexes.map((i) => answers[i]!.name).join(', ')}.`);
  }

  // Answers whose keys are a typo apart: a guess between them would be rejected as ambiguous.
  const keys = index.entries;
  for (let i = 0; i < keys.length; i++) {
    for (let j = i + 1; j < keys.length; j++) {
      const a = keys[i]!;
      const b = keys[j]!;
      if (a.index === b.index) continue;
      const allowed = Math.min(typoAllowance(a.key.length), typoAllowance(b.key.length));
      if (allowed > 0 && editDistance(a.key, b.key, allowed) <= allowed) {
        warn(`"${answers[a.index]!.name}" and "${answers[b.index]!.name}" are a typo apart ("${a.key}" / "${b.key}").`);
      }
    }
  }

  for (const a of answers) if (!keyOf(a.name, strip)) err(`"${a.name}" has no letters or numbers.`);

  if (problems.some((p) => p.level === 'error')) return { bank: null, problems };
  return {
    bank: { id: f.id!, prompt: f.prompt!.trim(), status: f.status ?? 'ready', strip, answers },
    problems,
  };
}
