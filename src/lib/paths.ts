/** Builds a site-relative URL that respects the base path (e.g. /one-in-a-beaver on GitHub Pages). */
export function url(path = ''): string {
  const base = (import.meta.env.BASE_URL ?? '/').replace(/\/+$/, '');
  const clean = path.replace(/^\/+/, '');
  return `${base}/${clean}`;
}
