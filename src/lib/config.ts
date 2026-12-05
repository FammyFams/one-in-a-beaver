// Game rules decided in the vault note "One in a Beaver" (2026-12-04).
export const PROMPTS_PER_DAY = 7;
export const SECONDS_PER_PROMPT = 25;
/** Guesses that arrive this long after the timer hits zero still count (slow devices, clock jitter). */
export const GRACE_MS = 300;
/** The game day rolls over at midnight in this time zone. */
export const TIME_ZONE = 'America/Los_Angeles';
/** Longest guess the input accepts. */
export const MAX_GUESS_LENGTH = 60;
/** Wrong guesses kept per prompt (keeps saved progress small). */
export const MAX_WRONG_KEPT = 30;
