import type { APIRoute } from 'astro';
import { adsenseClient } from '../lib/ads.ts';

// AdSense checks https://oneinabeaver.io/ads.txt. It lists the publisher ID once ads are configured.
export const GET: APIRoute = () => {
  const client = adsenseClient();
  const body = client
    ? `google.com, ${client.replace(/^ca-/, '')}, DIRECT, f08c47fec0942fa0\n`
    : '# No ad sellers yet.\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
