// AdSense settings come from build-time environment variables. Ads stay off until both are set.
// The values are checked so nothing unexpected ends up in a script URL or attribute.

const CLIENT = /^ca-pub-\d{10,20}$/;
const SLOT = /^\d{6,20}$/;

export function adsenseClient(): string | null {
  const v = import.meta.env.PUBLIC_ADSENSE_CLIENT;
  return typeof v === 'string' && CLIENT.test(v) ? v : null;
}

export function adsenseSlot(): string | null {
  const v = import.meta.env.PUBLIC_ADSENSE_SLOT;
  return typeof v === 'string' && SLOT.test(v) ? v : null;
}
