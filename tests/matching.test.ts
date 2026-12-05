import { describe, expect, it } from 'vitest';
import { buildIndex, editDistance, keyOf, matchGuess, tokens } from '../src/lib/normalize.ts';
import { parseAnswerLine } from '../src/lib/bank.ts';

const bridges = [
  'Hawthorne Bridge',
  'St. Johns Bridge',
  'Tilikum Crossing | Bridge of the People',
  'Ross Island Bridge',
  'Steel Bridge',
  'Glenn L. Jackson Memorial Bridge | Glenn Jackson Bridge | I-205 Bridge',
].map(parseAnswerLine);
const strip = ['bridge', 'crossing'];
const index = buildIndex(bridges, strip);
const nameOf = (guess: string) => {
  const m = matchGuess(index, guess);
  return m.kind === 'match' ? bridges[m.index]!.name : null;
};

describe('normalizing', () => {
  it('lowercases, drops punctuation and accents, and expands St./Mt.', () => {
    expect(tokens("  St. John's  Café ")).toEqual(['saint', 'johns', 'cafe']);
    expect(tokens('Mt. Hood & Co')).toEqual(['mount', 'hood', 'and', 'co']);
  });

  it('drops a leading "the" and strip words, but never everything', () => {
    expect(keyOf('The Hawthorne Bridge', strip)).toBe('hawthorne');
    expect(keyOf('bridge', strip)).toBe('bridge');
    expect(keyOf('The', strip)).toBe('the');
  });
});

describe('matching guesses', () => {
  it('accepts the full name, short forms and aliases', () => {
    expect(nameOf('Hawthorne Bridge')).toBe('Hawthorne Bridge');
    expect(nameOf('hawthorne')).toBe('Hawthorne Bridge');
    expect(nameOf('the hawthorne')).toBe('Hawthorne Bridge');
    expect(nameOf('saint johns')).toBe('St. Johns Bridge');
    expect(nameOf('St Johns Bridge')).toBe('St. Johns Bridge');
    expect(nameOf('bridge of the people')).toBe('Tilikum Crossing');
    expect(nameOf('I-205 bridge')).toBe('Glenn L. Jackson Memorial Bridge');
    expect(nameOf('glenn jackson')).toBe('Glenn L. Jackson Memorial Bridge');
  });

  it('ignores spacing differences', () => {
    expect(nameOf('rossisland')).toBe('Ross Island Bridge');
  });

  it('forgives small typos on longer names', () => {
    expect(nameOf('hawthrone')).toBe('Hawthorne Bridge');
    expect(nameOf('tillikum')).toBe('Tilikum Crossing');
  });

  it('is strict on short words', () => {
    expect(nameOf('stel')).toBe('Steel Bridge'); // 4+ letters allow one typo
    expect(nameOf('ste')).toBeNull(); // 3 letters: exact only
    expect(nameOf('stl')).toBeNull();
  });

  it('rejects things that are not in the bank', () => {
    expect(nameOf('Golden Gate')).toBeNull();
    expect(nameOf('bridge')).toBeNull();
    expect(nameOf('')).toBeNull();
    expect(nameOf('   !!! ')).toBeNull();
  });

  it('rejects a typo that is equally close to two answers', () => {
    const idx = buildIndex([parseAnswerLine('Brown Trout'), parseAnswerLine('Brook Trout')]);
    expect(matchGuess(idx, 'browk trout').kind).toBe('none');
    expect(matchGuess(idx, 'brovk trout')).toEqual({ kind: 'match', index: 1, typo: true });
    expect(matchGuess(idx, 'brown trout')).toEqual({ kind: 'match', index: 0, typo: false });
  });

  it('reports keys claimed by two answers', () => {
    const idx = buildIndex([parseAnswerLine('Portland Thorns | Thorns'), parseAnswerLine('Thorns FC | Thorns')]);
    expect(idx.conflicts).toEqual([{ key: 'thorns', indexes: [0, 1] }]);
  });
});

describe('edit distance', () => {
  it('counts swaps as one edit', () => {
    expect(editDistance('abcd', 'abdc')).toBe(1);
    expect(editDistance('kitten', 'sitting')).toBe(3);
    expect(editDistance('same', 'same')).toBe(0);
  });
  it('stops early past the limit', () => {
    expect(editDistance('aaaaaaaa', 'bbbbbbbb', 2)).toBe(3);
  });
});
