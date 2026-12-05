import type { APIRoute } from 'astro';
import { url } from '../lib/paths.ts';

// Day files hold answers, so search engines are asked to skip them.
export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL(url('sitemap-index.xml'), site);
  return new Response(`User-agent: *\nAllow: /\nDisallow: ${url('days/')}\n\nSitemap: ${sitemap.href}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
