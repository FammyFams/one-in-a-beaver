import { useEffect } from 'preact/hooks';
import { adsenseClient, adsenseSlot } from '../lib/ads.ts';

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/** One responsive AdSense unit with space reserved, so the page doesn't jump when it fills. */
export default function AdSlot() {
  const client = adsenseClient();
  const slot = adsenseSlot();

  useEffect(() => {
    if (!client || !slot) return;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers and failed loads are fine: the space just stays empty.
    }
  }, [client, slot]);

  if (!client || !slot) return null;
  return (
    <aside class="ad" aria-label="Advertisement">
      <p class="ad-label">Advertisement</p>
      <ins
        class="adsbygoogle"
        data-ad-client={client}
        data-ad-slot={slot}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </aside>
  );
}
