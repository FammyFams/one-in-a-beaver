import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { decodeDay } from '../lib/codec.ts';
import { answersOf, parseDayPayload, type DayPayload } from '../lib/day.ts';
import { buildIndex, keyOf, matchGuess, type MatchIndex } from '../lib/normalize.ts';
import { formatLongDate, gameDate } from '../lib/dates.ts';
import { GRACE_MS, MAX_GUESS_LENGTH, PROMPTS_PER_DAY, SECONDS_PER_PROMPT } from '../lib/config.ts';
import {
  PROMPT_MS,
  acceptAnswer,
  addWrongGuess,
  currentStreak,
  expire,
  newDayState,
  parseDayState,
  parseStats,
  positionOf,
  recordFinishedDay,
  ringsOf,
  remainingMs,
  scoreOf,
  startPrompt,
  type DayState,
  type Stats,
} from '../lib/state.ts';
import { TIERS, tierByLevel } from '../lib/tiers.ts';
import { url } from '../lib/paths.ts';
import LogSlice from './LogSlice.tsx';
import Results from './Results.tsx';

const dayKey = (date: string) => `oiab:v1:day:${date}`;
const STATS_KEY = 'oiab:v1:stats';

function readStored(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private browsing or full storage: the game still works, it just won't survive a reload.
  }
}

type Load =
  | { status: 'loading' }
  | { status: 'missing'; date: string }
  | { status: 'error' }
  | { status: 'ready'; day: DayPayload; indexes: MatchIndex[] };

interface Props {
  shareUrl: string;
}

export default function Game({ shareUrl }: Props) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [state, setState] = useState<DayState | null>(null);
  const [stats, setStats] = useState<Stats>(() => parseStats(null));

  // Load today's prompts (Pacific time) and any saved progress.
  useEffect(() => {
    const date = gameDate();
    setStats(parseStats(readStored(STATS_KEY)));
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(url(`days/${date}.json`), { cache: 'no-cache' });
        if (res.status === 404) {
          if (!cancelled) setLoad({ status: 'missing', date });
          return;
        }
        if (!res.ok) throw new Error(String(res.status));
        const body = (await res.json()) as { v?: number; d?: unknown };
        if (body.v !== 1 || typeof body.d !== 'string') throw new Error('bad file');
        const day = parseDayPayload(decodeDay(date, body.d), date);
        if (!day) throw new Error('bad day');
        const indexes = day.prompts.map((p) => buildIndex(answersOf(p), p.strip));
        if (cancelled) return;
        setState(parseDayState(readStored(dayKey(date)), date) ?? newDayState(date));
        setLoad({ status: 'ready', day, indexes });
      } catch {
        if (!cancelled) setLoad({ status: 'error' });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Save progress whenever it changes.
  useEffect(() => {
    if (state) store(dayKey(state.date), state);
  }, [state]);

  // Count a finished day once.
  useEffect(() => {
    if (!state || state.counted || positionOf(state).phase !== 'done') return;
    const next = recordFinishedDay(parseStats(readStored(STATS_KEY)), state.date, scoreOf(state));
    store(STATS_KEY, next);
    setStats(next);
    setState({ ...state, counted: true });
  }, [state]);

  if (load.status === 'loading' || (load.status === 'ready' && !state)) {
    return (
      <section class="screen intro" aria-busy="true">
        <h1 class="day-title">Today's game</h1>
        <p class="lede">Loading today's prompts.</p>
      </section>
    );
  }
  if (load.status === 'missing') {
    return (
      <section class="screen intro">
        <h1 class="day-title">{formatLongDate(load.date)}</h1>
        <p class="lede">Today's prompts aren't posted yet. Check back in a little while.</p>
        <p>
          <a href={url('archive/')}>Browse past days</a>
        </p>
      </section>
    );
  }
  if (load.status === 'error' || !state) {
    return (
      <section class="screen intro">
        <h1 class="day-title">Today's game didn't load</h1>
        <p class="lede">Check your connection, then reload the page.</p>
        <p>
          <button class="button" type="button" onClick={() => location.reload()}>
            Reload
          </button>
        </p>
      </section>
    );
  }

  return <Board day={load.day} indexes={load.indexes} state={state} setState={(fn) => setState((s) => (s ? fn(s) : s))} stats={stats} shareUrl={shareUrl} />;
}

interface BoardProps {
  day: DayPayload;
  indexes: MatchIndex[];
  state: DayState;
  setState: (update: (s: DayState) => DayState) => void;
  stats: Stats;
  shareUrl: string;
}

function Board({ day, indexes, state, setState, stats, shareUrl }: BoardProps) {
  const pos = positionOf(state);
  const playedHere = useRef(false);
  if (pos.phase === 'playing') playedHere.current = true;

  // Time out the current prompt, also after the tab was in the background.
  useEffect(() => {
    if (pos.phase !== 'playing') return;
    const check = () => setState((s) => expire(s, Date.now()));
    const left = remainingMs(pos.startedAt, Date.now()) + GRACE_MS;
    const timer = window.setTimeout(check, left + 20);
    document.addEventListener('visibilitychange', check);
    check();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, [pos.phase, pos.phase === 'playing' ? pos.index : -1]);

  const begin = () => setState((s) => startPrompt(s, Date.now()));

  if (pos.phase === 'intro') return <Intro date={state.date} streak={currentStreak(stats, state.date)} onStart={begin} />;
  if (pos.phase === 'between') {
    return <Between day={day} state={state} index={pos.index - 1} onNext={begin} />;
  }
  if (pos.phase === 'playing') {
    return (
      <Play
        key={pos.index}
        day={day}
        index={pos.index}
        matcher={indexes[pos.index]!}
        state={state}
        startedAt={pos.startedAt}
        setState={setState}
      />
    );
  }
  return <Results day={day} state={state} stats={stats} shareUrl={shareUrl} focusOnMount={playedHere.current} />;
}

function Intro({ date, streak, onStart }: { date: string; streak: number; onStart: () => void }) {
  return (
    <section class="screen intro">
      <h1 class="day-title">{formatLongDate(date)}</h1>
      <p class="lede">
        Seven Portland prompts, {SECONDS_PER_PROMPT} seconds each. Type anything that fits. The rarer your answer, the more it's
        worth.
      </p>
      <ol class="ladder" aria-label="Points for each tier, from most common to rarest">
        {TIERS.map((t) => (
          <li key={t.id} data-tier={t.level}>
            <span class="swatch" aria-hidden="true" />
            <span class="name">{t.name}</span>
            <span class="pts">{t.points} points</span>
          </li>
        ))}
      </ol>
      <p class="rule">
        Your first answer that's in the answer bank counts. Anything else doesn't, so keep guessing until the timer runs out.
      </p>
      <button class="button wide start" type="button" onClick={onStart}>
        Start today's game
      </button>
      {streak > 1 && <p class="streak-note">You're on a {streak}-day streak.</p>}
    </section>
  );
}

interface PlayProps {
  day: DayPayload;
  index: number;
  matcher: MatchIndex;
  state: DayState;
  startedAt: number;
  setState: (update: (s: DayState) => DayState) => void;
}

function Play({ day, index, matcher, state, startedAt, setState }: PlayProps) {
  const prompt = day.prompts[index]!;
  const [now, setNow] = useState(() => Date.now());
  const [guess, setGuess] = useState('');
  const [feedback, setFeedback] = useState('');
  const [shake, setShake] = useState(0);
  const [warning, setWarning] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const elapsedAtMount = useMemo(() => Math.min(PROMPT_MS, Math.max(0, Date.now() - startedAt)), [startedAt]);

  useEffect(() => {
    inputRef.current?.focus();
    const tick = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(tick);
  }, []);

  const left = remainingMs(startedAt, now);
  const secs = Math.ceil(left / 1000);

  // Spoken warnings for screen reader users, once each.
  useEffect(() => {
    if (secs === 10 || secs === 5) setWarning(`${secs} seconds left`);
  }, [secs]);

  useEffect(() => {
    if (!shake) return;
    const t = window.setTimeout(() => setShake(0), 400);
    return () => window.clearTimeout(t);
  }, [shake]);

  const wrong = state.wrong[index] ?? [];

  const submit = (e: Event) => {
    e.preventDefault();
    const text = guess.trim();
    if (!text) {
      setFeedback('Type an answer first.');
      inputRef.current?.focus();
      return;
    }
    const at = Date.now();
    if (at - startedAt > PROMPT_MS + GRACE_MS) {
      setState((s) => expire(s, at));
      return;
    }
    const match = matchGuess(matcher, text);
    if (match.kind === 'match') {
      const [name, tier] = prompt.answers[match.index]!;
      setState((s) => acceptAnswer(s, index, text, name, tier));
      return;
    }
    const tried = wrong.some((w) => keyOf(w) === keyOf(text));
    setState((s) => (tried ? s : addWrongGuess(s, index, text)));
    setFeedback(tried ? `You already tried “${text}”.` : `“${text}” isn't in the answer bank. Keep going.`);
    setShake((n) => n + 1);
    setGuess('');
    inputRef.current?.focus();
  };

  return (
    <section class="screen play" aria-labelledby="prompt-text">
      <div class="play-top">
        <p class="count">
          Prompt {index + 1} of {PROMPTS_PER_DAY}
        </p>
        <LogSlice className="mini" rings={ringsOf(state.results)} label="" />
      </div>

      <h1 id="prompt-text" class="prompt">
        {prompt.prompt}
      </h1>

      <div class={`timer${secs <= 8 ? ' low' : ''}`}>
        <div class="timer-track" aria-hidden="true">
          <div
            class="timer-fill"
            style={{ animationDuration: `${PROMPT_MS}ms`, animationDelay: `-${elapsedAtMount}ms` }}
          />
        </div>
        <p class="timer-secs" aria-hidden="true">
          {secs}
        </p>
        <p class="visually-hidden" role="status">
          {warning}
        </p>
      </div>

      <form class={`guess${shake ? ' shake' : ''}`} onSubmit={submit} autocomplete="off">
        <label for="guess-input" class="visually-hidden">
          Your answer
        </label>
        <input
          ref={inputRef}
          id="guess-input"
          name="guess"
          class="guess-input"
          type="text"
          value={guess}
          maxLength={MAX_GUESS_LENGTH}
          onInput={(e) => setGuess((e.currentTarget as HTMLInputElement).value)}
          autocomplete="off"
          autocapitalize="off"
          autocorrect="off"
          spellcheck={false}
          enterkeyhint="go"
          placeholder="Your answer"
          aria-describedby="guess-feedback"
        />
        <button class="button" type="submit">
          Guess
        </button>
      </form>

      <p id="guess-feedback" class="feedback" role="status" aria-live="polite">
        {feedback}
      </p>

      {wrong.length > 0 && (
        <div class="misses">
          <p id="misses-label" class="misses-label">Not in the bank</p>
          <ul aria-labelledby="misses-label">
            {wrong.map((w, i) => (
              <li key={i}>
                <s>{w}</s>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function rarestOthers(prompt: DayPayload['prompts'][number], skip: string | null, count = 3): string[] {
  const list = answersOf(prompt)
    .filter((a) => a.name !== skip)
    .sort((a, b) => b.tier - a.tier);
  const top = list[0]?.tier ?? 0;
  return list.filter((a) => a.tier === top).slice(0, count).map((a) => a.name);
}

function joinNames(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function Between({ day, state, index, onNext }: { day: DayPayload; state: DayState; index: number; onNext: () => void }) {
  const result = state.results[index];
  const prompt = day.prompts[index]!;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const shownAt = useRef(Date.now());

  useEffect(() => {
    shownAt.current = Date.now();
    buttonRef.current?.focus();
  }, [index]);

  // A held Enter key from the last guess shouldn't skip straight into the next timer.
  const next = () => {
    if (Date.now() - shownAt.current < 350) return;
    onNext();
  };

  const rare = rarestOthers(prompt, result?.s === 'ok' ? result.answer : null);
  const tier = result?.s === 'ok' ? tierByLevel(result.tier) : null;
  const typed = result?.s === 'ok' && keyOf(result.guess) !== keyOf(result.answer) ? result.guess : null;

  return (
    <section class="screen between" aria-labelledby="between-title">
      <p class="count">
        Prompt {index + 1} of {PROMPTS_PER_DAY}: {prompt.prompt}
      </p>
      {result?.s === 'ok' && tier ? (
        <div id="verdict" class="verdict" data-tier={tier.level}>
          <span class="chip" data-tier={tier.level}>
            {tier.name}
          </span>
          <h1 id="between-title" class="verdict-answer">
            {result.answer}
          </h1>
          <p class="verdict-points">+{tier.points} points</p>
          {typed && <p class="verdict-typed">You typed “{typed}”.</p>}
        </div>
      ) : (
        <div id="verdict" class="verdict" data-tier="0">
          <span class="chip" data-tier="0">
            No answer
          </span>
          <h1 id="between-title" class="verdict-answer">
            Time's up
          </h1>
          <p class="verdict-points">No points for this one.</p>
        </div>
      )}
      {rare.length > 0 && (
        <p class="rare-peek">
          {tier?.level === 5 ? 'Other rare ones' : 'Rarest answers'}: {joinNames(rare)}.
        </p>
      )}
      <p class="running">
        {scoreOf(state)} points so far, {PROMPTS_PER_DAY - index - 1} {PROMPTS_PER_DAY - index - 1 === 1 ? 'prompt' : 'prompts'} to go.
      </p>
      <button ref={buttonRef} class="button wide" type="button" onClick={next} aria-describedby="verdict">
        Next prompt
      </button>
      <p class="hint">The {SECONDS_PER_PROMPT}-second timer starts when you press it.</p>
    </section>
  );
}
