// The day's result as a cross-section of a log: one growth ring per prompt,
// prompt 1 at the heart and prompt 7 under the bark, colored by tier.
// A beaver has taken a bite out of the right side. Also used as the logo.

/** Per ring: a tier level 1-5, 0 for a blank (timed out), or null for not played yet. */
export type RingValue = number | null;

interface Props {
  rings: readonly RingValue[];
  /** Empty for decorative use (e.g. next to the wordmark). */
  label: string;
  draw?: boolean;
  className?: string;
}

const C = 50;
const BARK = 48;
const WOOD = 44.5;
const INNER = 5;

function bitePoints(): string {
  // A wedge from outside the bark into the rings, with a ragged (gnawed) inner edge.
  const from = -40;
  const to = -4;
  const pts: string[] = [];
  const at = (deg: number, r: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(C + r * Math.cos(a)).toFixed(2)},${(C + r * Math.sin(a)).toFixed(2)}`;
  };
  pts.push(at(from, 60));
  const teeth = 9;
  for (let i = 0; i <= teeth; i++) {
    const deg = from + ((to - from) * i) / teeth;
    pts.push(at(deg, i % 2 === 0 ? 38 : 34.5));
  }
  pts.push(at(to, 60));
  return pts.join(' ');
}

const BITE = bitePoints();

export default function LogSlice({ rings, label, draw = false, className = '' }: Props) {
  const width = (WOOD - INNER) / rings.length;
  return (
    <svg
      class={`slice${draw ? ' draw' : ''}${className ? ` ${className}` : ''}`}
      viewBox="0 0 100 100"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': 'true' })}
    >
      <circle class="bark" cx={C} cy={C} r={BARK} />
      <circle class="wood" cx={C} cy={C} r={WOOD} />
      {rings.map((value, i) => {
        const r = INNER + width * (i + 0.5);
        const kind = value === null ? 'pending' : value === 0 ? 'blank' : `t${value}`;
        return (
          <circle
            key={i}
            class={`ring r${i + 1} ${kind}`}
            cx={C}
            cy={C}
            r={r}
            stroke-width={width * 0.8}
            pathLength={1}
            transform={`rotate(-90 ${C} ${C})`}
          />
        );
      })}
      {rings.map((_, i) => (
        <circle key={`g${i}`} class="grain" cx={C} cy={C} r={INNER + width * (i + 1)} />
      ))}
      <circle class="pith" cx={C} cy={C} r={2.2} />
      <polygon class="bite" points={BITE} />
    </svg>
  );
}
