# One in a Beaver

Daily Portland rarity-answer game. Live at oneinabeaver.io. Plan and decisions: vault note `A:\Users\matth\Desktop\obsidian brain\1 - Projects\One in a Beaver.md`. Log changes there.

## Rules (decided by the user, don't change without asking)
- 7 prompts a day; the day rolls over at midnight Pacific time.
- 25-second timer per prompt, with no skip. If time runs out, the prompt stays blank for 0 points.
- The first guess that's in the answer bank locks in. Wrong guesses can be retried until time runs out.
- Points by tier: Tourist 10, Transplant 25, Local 50, Old-Timer 75, One in a Beaver 100 (`src/lib/tiers.ts`, `src/lib/config.ts`).

## Stack
- Astro 7, static output, with one Preact island (`src/components/Game.tsx`). Vanilla CSS in `src/styles/`.
- **Node 22.23.4 or newer** (Astro requires it). Scripts in `scripts/*.ts` run on Node's built-in type stripping.
- Hosted on Cloudflare (Workers static assets, `wrangler.jsonc`). GitHub Actions deploys on push and daily after Pacific midnight.
- No backend. Progress is kept in localStorage (`oiab:v1:*`) and checked before use (`src/lib/state.ts`).

## Commands
`npm run dev`, `npm test`, `npm run check`, `npm run build` (runs `validate` first), `npm run plan`, `npm run import-sheet`.

## Content
- `content/prompts/<id>.json`: answers by tier, written as `"Name | alias | alias"`. Use `status: "draft"` until the facts are checked.
- `content/schedule.json`: never edit today or past days (the archive depends on them). Use `npm run plan` / `--replan`.
- After any content change, run `npm run validate` and `npm test`.

## Design
- Tokens are in `src/styles/global.css`: overcast sage background, fir ink, and tier colors (gray, river teal, moss, cedar, heartwood gold). Prompts and headings use Zilla Slab; body text uses Atkinson Hyperlegible Next. Its zero is always slashed: there is no alternate glyph, so `font-feature-settings: "zero" 0` does nothing. Big numbers use Zilla Slab.
- The signature element is the log slice (`LogSlice.tsx`): 7 growth rings, one per prompt, with a beaver bite. It's also the logo and favicon. Keep the boldness there.
- Retro Portland background: `src/assets/scene.svg` is drawn by `scripts/draw-scene.mjs` (edit the script, rerun `node scripts/draw-scene.mjs`). It shows a striped sun, Mount Hood, the West Hills, a skyline, a gothic-tower bridge, a leaping sockeye, and a beaver by a gnawed stump and a ring-cut log. It is fixed at the bottom of the screen. Page content sits on the `.board` panel (paper, ink border, hard offset shadow, sunset stripes on top), which also holds the footer so no text ever sits on the illustration.
- Keep the look original: nothing from Krillion, and nothing resembling Oregon State's beaver or its orange-and-black colors.
- Avoid all-caps eyebrow labels, "A · B" meta strings, arrows on buttons and identical card grids.

## Security
- The CSP meta tag comes from `security.csp` in `astro.config.mjs` (it hashes inline scripts and styles). Don't add inline `style="..."` attributes in server-rendered markup; setting styles from JS inside the island is fine.
- `public/_headers` sets the real security headers on Cloudflare.
- Never put secrets in `PUBLIC_*` variables. Cloudflare credentials live only in GitHub Actions secrets.

## Skills to use here
- **Design:** frontend-design, impeccable, better-interface.
- **Accessibility:** better-accessibility.
- **Testing:** webapp-testing. Python isn't installed, so use Node playwright-core with Edge (`channel: 'msedge'`).
- **Before launch:** security-review.
