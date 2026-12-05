import { PROMPTS_PER_DAY } from './config.ts';
import { formatShortDate } from './dates.ts';
import { BLANK_EMOJI, TIERS, tierByLevel } from './tiers.ts';
import { scoreOf, type DayState } from './state.ts';

export const MAX_SCORE = PROMPTS_PER_DAY * TIERS[TIERS.length - 1]!.points;

export function shareText(state: DayState, url: string): string {
  const squares = state.results.map((r) => (r?.s === 'ok' ? tierByLevel(r.tier).emoji : BLANK_EMOJI)).join('');
  return [`One in a Beaver, ${formatShortDate(state.date)}`, squares, `${scoreOf(state)} of ${MAX_SCORE} points`, url].join('\n');
}
