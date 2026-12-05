import { describe, expect, it } from 'vitest';
import { addDays, daysBetween, gameDate, isIsoDate, msUntilNextGameDay } from '../src/lib/dates.ts';
import { banksFor, planDays, rotationFor, validateSchedule } from '../src/lib/schedule.ts';

describe('Pacific time game days', () => {
  it('rolls over at midnight Pacific, not UTC', () => {
    // 07:59 UTC on Dec 5 is 23:59 on Dec 4 in Portland (PST, UTC-8).
    expect(gameDate(new Date('2026-12-05T07:59:00Z'))).toBe('2026-12-04');
    expect(gameDate(new Date('2026-12-05T08:00:00Z'))).toBe('2026-12-05');
    // Summer (PDT, UTC-7).
    expect(gameDate(new Date('2026-07-04T06:59:00Z'))).toBe('2026-07-03');
    expect(gameDate(new Date('2026-07-04T07:00:00Z'))).toBe('2026-07-04');
  });

  it('counts down to the next Pacific midnight', () => {
    expect(msUntilNextGameDay(new Date('2026-12-05T07:59:00Z'))).toBe(60_000);
  });

  it('does date math on plain dates', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-14', -14)).toBe('2027-02-28');
    expect(daysBetween('2026-12-04', '2027-01-03')).toBe(30);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-12-04')).toBe(true);
    expect(isIsoDate('12/04/2026')).toBe(false);
  });
});

const ids = Array.from({ length: 16 }, (_, i) => `bank-${String(i).padStart(2, '0')}`);

describe('schedule', () => {
  it('rotation gives 7 different banks a day and is stable', () => {
    const a = rotationFor('2026-12-10', '2026-12-04', ids);
    expect(new Set(a).size).toBe(7);
    expect(rotationFor('2026-12-10', '2026-12-04', ids)).toEqual(a);
  });

  it('listed days win over the rotation, and nothing before launch', () => {
    const fixed = ids.slice(0, 7);
    const schedule = { launch: '2026-12-04', days: { '2026-12-05': fixed } };
    expect(banksFor('2026-12-05', schedule, ids)).toEqual(fixed);
    expect(banksFor('2026-12-03', schedule, ids)).toBeNull();
  });

  it('planning spreads banks out and never changes days before "from"', () => {
    const past = { '2026-12-04': ids.slice(0, 7) };
    const plan = planDays({ launch: '2026-12-04', days: past }, ids, '2026-12-05', '2026-12-20', true);
    expect(plan.days['2026-12-04']).toEqual(ids.slice(0, 7));
    const dec5 = plan.days['2026-12-05']!;
    expect(dec5.some((id) => past['2026-12-04'].includes(id))).toBe(false);
    for (const banks of Object.values(plan.days)) expect(new Set(banks).size).toBe(7);
    // Every bank gets used across the first few days.
    const used = new Set(['2026-12-04', '2026-12-05', '2026-12-06'].flatMap((d) => plan.days[d]!));
    expect(used.size).toBe(16);
  });

  it('validation catches bad days', () => {
    const ready = new Set(ids);
    const bad = validateSchedule({ launch: '2026-12-04', days: { '2026-12-05': ['bank-00', 'bank-00'], '2026-12-01': ids.slice(0, 7) } }, ready);
    expect(bad.schedule).toBeNull();
    expect(bad.problems.map((p) => p.message).join(' ')).toMatch(/exactly 7/);
    expect(bad.problems.map((p) => p.message).join(' ')).toMatch(/before the launch/);
  });
});
