// Rarity tiers, from most common (level 1) to rarest (level 5).
// Change names or points here; everything else reads from this list.

export const TIER_IDS = ['tourist', 'transplant', 'local', 'oldtimer', 'beaver'] as const;
export type TierId = (typeof TIER_IDS)[number];

export interface Tier {
  id: TierId;
  level: number;
  name: string;
  points: number;
  /** Used in the copyable share text. */
  emoji: string;
  blurb: string;
}

export const TIERS: readonly Tier[] = [
  { id: 'tourist', level: 1, name: 'Tourist', points: 10, emoji: '⬜', blurb: 'The answer everybody gives.' },
  { id: 'transplant', level: 2, name: 'Transplant', points: 25, emoji: '🟦', blurb: 'You have been here a year or two.' },
  { id: 'local', level: 3, name: 'Local', points: 50, emoji: '🟩', blurb: 'You know your way around.' },
  { id: 'oldtimer', level: 4, name: 'Old-Timer', points: 75, emoji: '🟫', blurb: 'You remember when it was different.' },
  { id: 'beaver', level: 5, name: 'One in a Beaver', points: 100, emoji: '🦫', blurb: 'Almost nobody thinks of this one.' },
];

export const BLANK_EMOJI = '⬛';

export function tierByLevel(level: number): Tier {
  const tier = TIERS[level - 1];
  if (!tier) throw new Error(`Unknown tier level ${level}`);
  return tier;
}

export function tierById(id: string): Tier | undefined {
  return TIERS.find((t) => t.id === id);
}
