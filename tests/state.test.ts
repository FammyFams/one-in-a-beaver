import { describe, expect, it } from 'vitest';
import {
  PROMPT_MS,
  acceptAnswer,
  addWrongGuess,
  currentStreak,
  emptyStats,
  expire,
  newDayState,
  parseDayState,
  parseStats,
  positionOf,
  recordFinishedDay,
  remainingMs,
  scoreOf,
  startPrompt,
} from '../src/lib/state.ts';
import { decodeDay, encodeDay } from '../src/lib/codec.ts';
import { parseDayPayload } from '../src/lib/day.ts';
import { shareText } from '../src/lib/share.ts';
import { GRACE_MS } from '../src/lib/config.ts';

const DATE = '2026-12-04';

describe('a day of play', () => {
  it('moves intro -> playing -> between -> ... -> done', () => {
    let s = newDayState(DATE);
    expect(positionOf(s)).toEqual({ phase: 'intro' });
    s = startPrompt(s, 1000);
    expect(positionOf(s)).toEqual({ phase: 'playing', index: 0, startedAt: 1000 });
    s = acceptAnswer(s, 0, 'hawthorne', 'Hawthorne Bridge', 1);
    expect(positionOf(s)).toEqual({ phase: 'between', index: 1 });
    for (let i = 1; i < 7; i++) {
      s = startPrompt(s, 2000 * i);
      s = expire(s, 2000 * i + PROMPT_MS + GRACE_MS);
    }
    expect(positionOf(s)).toEqual({ phase: 'done' });
    expect(scoreOf(s)).toBe(10);
  });

  it('only times out after the full 25 seconds plus grace', () => {
    let s = startPrompt(newDayState(DATE), 0);
    expect(expire(s, PROMPT_MS)).toBe(s);
    s = expire(s, PROMPT_MS + GRACE_MS);
    expect(s.results[0]).toEqual({ s: 'blank' });
  });

  it('a reload mid-prompt keeps the original start time', () => {
    const s = startPrompt(newDayState(DATE), 5000);
    const reloaded = parseDayState(JSON.parse(JSON.stringify(s)), DATE)!;
    expect(remainingMs(reloaded.startedAt[0]!, 5000 + 20_000)).toBe(5000);
    expect(startPrompt(reloaded, 99_999)).toBe(reloaded); // already running: no restart
  });

  it('a clock that jumped backwards counts as just started', () => {
    expect(remainingMs(10_000, 5_000)).toBe(PROMPT_MS);
  });

  it('keeps wrong guesses short and capped', () => {
    let s = startPrompt(newDayState(DATE), 0);
    for (let i = 0; i < 40; i++) s = addWrongGuess(s, 0, `guess ${i} ${'x'.repeat(100)}`);
    expect(s.wrong[0]!.length).toBe(30);
    expect(s.wrong[0]![0]!.length).toBeLessThanOrEqual(60);
  });
});

describe('saved data is untrusted', () => {
  it('rejects malformed or other-day state', () => {
    expect(parseDayState(null, DATE)).toBeNull();
    expect(parseDayState({ ...newDayState('2026-12-03') }, DATE)).toBeNull();
    expect(parseDayState({ ...newDayState(DATE), results: [{ s: 'ok', guess: 'x', answer: 'y', tier: 9 }] }, DATE)).toBeNull();
    expect(parseDayState({ ...newDayState(DATE), startedAt: ['soon', null, null, null, null, null, null] }, DATE)).toBeNull();
    expect(parseDayState(newDayState(DATE), DATE)).toEqual(newDayState(DATE));
  });

  it('cleans up stats', () => {
    expect(parseStats({ v: 1, played: -4, streak: 'lots', lastDate: 'yesterday' })).toEqual(emptyStats());
  });
});

describe('streaks', () => {
  it('grows on consecutive days and resets after a gap', () => {
    let st = recordFinishedDay(emptyStats(), '2026-12-04', 300);
    st = recordFinishedDay(st, '2026-12-05', 200);
    expect(st.streak).toBe(2);
    expect(recordFinishedDay(st, '2026-12-05', 999)).toBe(st); // same day twice counts once
    st = recordFinishedDay(st, '2026-12-08', 100);
    expect(st).toMatchObject({ streak: 1, maxStreak: 2, played: 3, best: 300, total: 600 });
    expect(currentStreak(st, '2026-12-09')).toBe(1);
    expect(currentStreak(st, '2026-12-10')).toBe(0);
  });
});

describe('day files', () => {
  const payload = {
    v: 1,
    date: DATE,
    prompts: Array.from({ length: 7 }, (_, i) => ({ id: `p${i}`, prompt: `Prompt ${i}`, strip: [], answers: [['Bridge', 3, 'alias']] })),
  };

  it('round-trip through the scrambler, and are unreadable as plain text', () => {
    const encoded = encodeDay(DATE, payload);
    expect(encoded).not.toContain('Bridge');
    expect(atob(encoded)).not.toContain('Bridge');
    expect(parseDayPayload(decodeDay(DATE, encoded), DATE)).toEqual(payload);
  });

  it('are rejected when malformed or for the wrong date', () => {
    expect(parseDayPayload(payload, '2026-12-05')).toBeNull();
    expect(parseDayPayload({ ...payload, prompts: payload.prompts.slice(1) }, DATE)).toBeNull();
    expect(parseDayPayload({ ...payload, sponsor: { name: 'x', message: 'y', url: 'javascript:alert(1)' } }, DATE)).toBeNull();
  });
});

describe('share text', () => {
  it('has one square per prompt and the score', () => {
    let s = startPrompt(newDayState(DATE), 0);
    s = acceptAnswer(s, 0, 'x', 'X', 5);
    for (let i = 1; i < 7; i++) s = expire(startPrompt(s, 0), PROMPT_MS + GRACE_MS);
    const text = shareText(s, 'https://oneinabeaver.io/');
    expect(text).toContain('🦫⬛⬛⬛⬛⬛⬛');
    expect(text).toContain('100 of 700 points');
    expect(text).toContain('Dec 4, 2026');
  });
});
