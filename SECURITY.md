# Security

Found a security problem with oneinabeaver.io or this code? Please report it privately through GitHub:
**Security** tab > **Report a vulnerability**. Don't open a public issue for it.

## How the site is protected

- It's a static site: there's no server code, database or login to attack.
- Every page carries a Content Security Policy that only allows the site's own scripts (by hash), plus Google's ad domains once ads are on.
- On Cloudflare, `public/_headers` adds HSTS, `nosniff`, a frame-blocking policy and a strict referrer policy.
- Player progress lives only in the browser's local storage, and the game checks it before trusting it.
- Day files are scrambled so answers aren't readable at a glance. This is not real secrecy: hidden answers would need a server.
- GitHub Actions run with read-only permissions by default and pin every action to a commit.
- Dependabot keeps npm packages and actions up to date.
