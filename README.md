# One in a Beaver

A daily Portland answer game at **[oneinabeaver.io](https://oneinabeaver.io)**. Seven prompts a day ("Name a bridge in Portland"), 25 seconds each. The first answer that's in the answer bank counts, and rarer answers score more:

| Tier | Points |
|---|---|
| Tourist | 10 |
| Transplant | 25 |
| Local | 50 |
| Old-Timer | 75 |
| One in a Beaver | 100 |

The day rolls over at midnight Pacific time. No accounts: progress and streaks live in the browser.

## Run it locally

You need **Node 22.23.4 or newer** (Astro requires it).

```sh
npm install
npm run dev        # http://localhost:4321
npm test           # unit tests
npm run check      # type check
npm run build      # checks content, then builds to dist/
npm run preview    # serve dist/
```

## Content

Each prompt is a file in `content/prompts/`, with answers grouped by tier. Write each answer as `Display name | alias | alias`:

```json
{
  "id": "bridges",
  "prompt": "Name a bridge in Portland",
  "status": "ready",
  "strip": ["bridge", "crossing"],
  "tiers": {
    "tourist": ["Hawthorne Bridge", "St. Johns Bridge"],
    "beaver": ["BNSF Railway Bridge 5.1 | Railroad Bridge 5.1"]
  }
}
```

- **Matching** ignores capitals, punctuation, accents and a leading "the". It reads "St." as "Saint" and "Mt." as "Mount", and drops the `strip` words, so "hawthorne" matches "Hawthorne Bridge". It allows 1 typo for 4+ letters and 2 typos for 9+, unless the typo is equally close to two answers.
- **`status: "draft"`** keeps a bank out of the schedule until it's checked.
- **`npm run validate`** catches broken files, answers claimed twice, and answers a typo apart.

### Schedule

`content/schedule.json` lists the 7 banks for each day. `npm run plan` fills in the next 60 days, picking the banks that went longest without being used. After adding banks, run `npm run plan -- --replan` to redo every day after today. Past days and today never change, so the archive stays accurate. Days that aren't planned fall back to a rotation, so the site never runs dry.

### From the Google Sheet

Set up two tabs, **Prompts** (`id | prompt | strip | status | note`) and **Answers** (`prompt_id | tier | answer | aliases`). Then publish each tab as CSV (File > Share > Publish to web) and run:

```sh
SHEET_PROMPTS_CSV="<url>" SHEET_ANSWERS_CSV="<url>" npm run import-sheet
npm run plan -- --replan
```

### Sponsors

Add a dated entry to `content/sponsors.json` (`name`, `message`, an https `url`). It shows on that day's results screen, marked as sponsored.

## Deploy (Cloudflare, oneinabeaver.io)

Every push to `main` builds and deploys. A daily run just after midnight Pacific adds yesterday to the archive. The site is static files served by Cloudflare (`wrangler.jsonc`), with no server code.

One-time setup:

1. **Cloudflare API token.** In Cloudflare: My Profile > API Tokens > Create Token > "Edit Cloudflare Workers". Limit it to your account and the `oneinabeaver.io` zone.
2. **GitHub secrets.** In the repo: Settings > Secrets and variables > Actions > Secrets. Add `CLOUDFLARE_API_TOKEN`, plus `CLOUDFLARE_ACCOUNT_ID` (from the Cloudflare dashboard's account home).
3. **Push to `main`.** Every push now deploys. The first deploy (done 2026-12-04 from a PC with `npx wrangler deploy`) attached oneinabeaver.io and www.oneinabeaver.io.
4. **www.** `wrangler.jsonc` already serves the site on www.oneinabeaver.io too, and every page names oneinabeaver.io as the official address. For a real redirect: in Rules > Redirect Rules, use the template "Redirect from WWW to root", then remove the www route from `wrangler.jsonc`.
5. **Cloudflare security settings.** SSL/TLS: Full (strict) and Always Use HTTPS. DNS: turn on DNSSEC.

To use GitHub Pages instead, add the repo variable `DEPLOY_TARGET=github-pages` and set Settings > Pages > Source to "GitHub Actions". Without the custom domain, also set `SITE_URL=https://fammyfams.github.io` and `BASE_PATH=/one-in-a-beaver`.

## Repo security (GitHub settings)

- Settings > Code security: turn on Dependabot alerts, secret scanning and push protection, and private vulnerability reporting.
- Settings > Branches: protect `main` and require the "build" check to pass.
- See `SECURITY.md` for what the site itself does.

## Ads

Ads are off until AdSense approves the site.

1. Apply at AdSense with `oneinabeaver.io`. The privacy page, how-to-play page and archive count as content.
2. Once approved, add repo Variables `ADSENSE_CLIENT` (`ca-pub-…`) and `ADSENSE_SLOT` (a display ad unit's ID), then rerun the workflow. The site then:
   - loads AdSense and widens the security policy to allow Google's ad domains,
   - fills `ads.txt`,
   - shows one ad on the results screen (never during play), and
   - switches the privacy page to its ads wording.
3. In AdSense > Privacy & messaging, publish a consent message for the EEA, UK and Switzerland.

Local sponsors (`content/sponsors.json`) need none of this.
