// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import sitemap from '@astrojs/sitemap';

// Where the site lives: oneinabeaver.io (Cloudflare). To serve it from a GitHub Pages project URL
// instead, set SITE_URL=https://fammyfams.github.io and BASE_PATH=/one-in-a-beaver.
const site = process.env.SITE_URL || 'https://oneinabeaver.io';
const base = process.env.BASE_PATH || '/';

// Ads stay off until an AdSense publisher ID is set (PUBLIC_ADSENSE_CLIENT=ca-pub-...).
const adsOn = Boolean(process.env.PUBLIC_ADSENSE_CLIENT);
const googleAds = [
  'https://pagead2.googlesyndication.com',
  'https://*.googlesyndication.com',
  'https://*.doubleclick.net',
  'https://*.google.com',
  'https://*.gstatic.com',
  'https://*.adtrafficquality.google',
];

export default defineConfig({
  site,
  base,
  trailingSlash: 'ignore',
  integrations: [preact(), sitemap({ filter: (page) => !page.includes('/days/') })],
  build: { format: 'directory' },
  security: {
    // Astro writes a Content-Security-Policy <meta> tag with hashes for its own scripts and styles.
    // GitHub Pages can't send real security headers, so this tag is the main browser-side protection.
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        `img-src 'self' data:${adsOn ? ` ${googleAds.join(' ')}` : ''}`,
        "font-src 'self'",
        `connect-src 'self'${adsOn ? ` ${googleAds.join(' ')}` : ''}`,
        `frame-src ${adsOn ? googleAds.join(' ') : "'none'"}`,
        "object-src 'none'",
        "base-uri 'self'",
        "form-action 'self'",
      ],
      scriptDirective: adsOn ? { resources: ["'self'", ...googleAds] } : undefined,
    },
  },
});
