import { useEffect, useRef, useState } from 'preact/hooks';
import { answersOf, type DayPayload } from '../lib/day.ts';
import { formatLongDate, gameDate, msUntilNextGameDay } from '../lib/dates.ts';
import { currentStreak, pointsOf, ringsOf, scoreOf, type DayState, type Stats } from '../lib/state.ts';
import { MAX_SCORE, shareText } from '../lib/share.ts';
import { TIERS, tierByLevel } from '../lib/tiers.ts';
import { url } from '../lib/paths.ts';
import LogSlice from './LogSlice.tsx';
import AdSlot from './AdSlot.tsx';

interface Props {
  day: DayPayload;
  state: DayState;
  stats: Stats;
  shareUrl: string;
  /** Move focus to the score (when the player just finished, so focus isn't lost). */
  focusOnMount?: boolean;
}

function countdown(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function Results({ day, state, stats, shareUrl, focusOnMount = false }: Props) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusOnMount) titleRef.current?.focus();
  }, []);
  const score = scoreOf(state);
  const [left, setLeft] = useState(() => msUntilNextGameDay());
  const [newDay, setNewDay] = useState(false);
  const [shared, setShared] = useState('');

  useEffect(() => {
    const tick = window.setInterval(() => {
      setLeft(msUntilNextGameDay());
      if (gameDate() !== state.date) setNewDay(true);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [state.date]);

  const share = async () => {
    const text = shareText(state, shareUrl);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) {
        await navigator.share({ text });
        return;
      }
      await navigator.clipboard.writeText(text);
      setShared('Copied. Paste it anywhere.');
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
      setShared("Couldn't copy. Your browser blocked the clipboard.");
    }
  };

  const best = state.results.reduce((top, r) => (r?.s === 'ok' && r.tier > top ? r.tier : top), 0);
  const streak = currentStreak(stats, state.date);

  return (
    <section class="screen results" aria-labelledby="results-title">
      <div class="results-head">
        <LogSlice
          className="big"
          draw
          rings={ringsOf(state.results)}
          label={`Today's log: ${state.results
            .map((r, i) => `prompt ${i + 1} ${r?.s === 'ok' ? tierByLevel(r.tier).name : 'blank'}`)
            .join(', ')}`}
        />
        <div class="score">
          <h1 id="results-title" class="score-total" ref={titleRef} tabIndex={-1}>{score} points</h1>
          <p class="score-sub">
            out of {MAX_SCORE}, {formatLongDate(state.date)}
          </p>
          {best > 0 && <p class="score-best">Rarest find: {tierByLevel(best).name}</p>}
        </div>
      </div>

      <div class="share-row">
        <button class="button" type="button" onClick={share}>
          Share result
        </button>
        <p class="share-status" role="status">
          {shared}
        </p>
      </div>

      <ol class="tally">
        {state.results.map((r, i) => {
          const prompt = day.prompts[i]!;
          const answers = answersOf(prompt);
          return (
            <li key={prompt.id} class="tally-row">
              <div class="tally-main">
                <p class="tally-prompt">{prompt.prompt}</p>
                <p class="tally-answer">
                  {r?.s === 'ok' ? r.answer : <span class="none">No answer</span>}
                </p>
              </div>
              <div class="tally-score">
                {r?.s === 'ok' ? (
                  <span class="chip" data-tier={r.tier}>
                    {tierByLevel(r.tier).name}
                  </span>
                ) : (
                  <span class="chip" data-tier="0">
                    Blank
                  </span>
                )}
                <span class="tally-pts">{pointsOf(r)}</span>
              </div>
              <details class="key">
                <summary>All {answers.length} answers</summary>
                {[...TIERS].reverse().map((t) => {
                  const inTier = answers.filter((a) => a.tier === t.level);
                  if (!inTier.length) return null;
                  return (
                    <div key={t.id} class="tier-group">
                      <span class="chip" data-tier={t.level}>
                        {t.name}
                      </span>
                      <ul>
                        {inTier.map((a) => (
                          <li key={a.name}>{r?.s === 'ok' && r.answer === a.name ? <mark>{a.name}</mark> : a.name}</li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </details>
            </li>
          );
        })}
      </ol>

      <dl class="stats">
        <div>
          <dt>Played</dt>
          <dd>{stats.played}</dd>
        </div>
        <div>
          <dt>Streak</dt>
          <dd>{streak}</dd>
        </div>
        <div>
          <dt>Longest streak</dt>
          <dd>{stats.maxStreak}</dd>
        </div>
        <div>
          <dt>Best score</dt>
          <dd>{stats.best}</dd>
        </div>
      </dl>

      <div class="next-game">
        {newDay ? (
          <>
            <p>A new game is ready.</p>
            <button class="button" type="button" onClick={() => location.reload()}>
              Play today's game
            </button>
          </>
        ) : (
          <p>
            Next game in <span class="clock">{countdown(left)}</span>
            <span class="visually-hidden">, at midnight Pacific time</span>
          </p>
        )}
      </div>

      {day.sponsor && (
        <aside class="sponsor" aria-label="Sponsor">
          <p class="sponsor-label">Today's game is sponsored by</p>
          <p class="sponsor-name">
            <a href={day.sponsor.url} rel="sponsored noopener" target="_blank">
              {day.sponsor.name}
            </a>
          </p>
          <p class="sponsor-message">{day.sponsor.message}</p>
        </aside>
      )}

      <AdSlot />

      <p class="archive-link">
        <a href={url('archive/')}>See past days</a>
      </p>
    </section>
  );
}
