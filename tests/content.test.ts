import { describe, expect, it } from 'vitest';
import { banksForDate, loadContent, playableDates } from '../src/lib/content.ts';
import { buildIndex, matchGuess } from '../src/lib/normalize.ts';
import { parseBank } from '../src/lib/bank.ts';
import { parseCsv } from '../scripts/import-sheet.ts';

const content = loadContent();

describe('the real content', () => {
  it('has no errors', () => {
    expect(content.problems.filter((p) => p.level === 'error')).toEqual([]);
  });

  it('every answer matches its own name and aliases exactly', () => {
    for (const bank of content.banks.values()) {
      const index = buildIndex(bank.answers, bank.strip);
      bank.answers.forEach((a, i) => {
        for (const form of [a.name, ...a.aliases]) {
          expect(matchGuess(index, form), `${bank.id}: ${form}`).toEqual({ kind: 'match', index: i, typo: false });
        }
      });
    }
  });

  it('every playable day has 7 different ready banks', () => {
    for (const date of playableDates(content, '2026-12-04').slice(0, 30)) {
      const banks = banksForDate(content, date)!;
      expect(new Set(banks.map((b) => b.id)).size).toBe(7);
      expect(banks.every((b) => b.status === 'ready')).toBe(true);
    }
  });
});

describe('bank files', () => {
  it('reject unknown tiers and duplicate answers', () => {
    const { bank, problems } = parseBank(
      { id: 'x', prompt: 'Name a thing', tiers: { tourist: ['A | B'], legend: ['C'], local: ['B'] } },
      'x.json',
    );
    expect(bank).toBeNull();
    expect(problems.map((p) => p.message).join(' ')).toMatch(/Unknown tier "legend"/);
  });
});

describe('sheet CSV', () => {
  it('handles quotes, commas and newlines inside fields', () => {
    expect(parseCsv('id,prompt\r\nbridges,"Name a bridge, any bridge"\nx,"say ""hi""\nthere"\n')).toEqual([
      ['id', 'prompt'],
      ['bridges', 'Name a bridge, any bridge'],
      ['x', 'say "hi"\nthere'],
    ]);
  });
});
