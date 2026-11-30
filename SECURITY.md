# Security policy

## Supported versions

FoundyCanvas is pre-1.0. Security fixes are made on the latest release on the `main` branch.

## Reporting a vulnerability

Please **do not** open a public issue for security problems. Use GitHub's *Report a vulnerability* (private security advisory) on the repository instead. Include steps to reproduce and the impact you observed. We aim to acknowledge reports within 7 days.

## Security model

FoundyCanvas is a static, client-only web app. There is no backend, account system or remote database.

- **Data at rest** lives in the browser's IndexedDB for the site's origin. Anyone with access to the browser profile can read it; FoundyCanvas does not encrypt local data.
- **No outbound data.** The app makes no network requests with user content. The only network traffic is loading the app itself (and the service worker updating it).
- **Imports are untrusted.** `.foundycanvas`/JSON files are parsed with `JSON.parse` and validated with Zod schemas; unknown fields are dropped, invalid nodes or connections are skipped with a warning, strings are length-limited, identifiers are regenerated, and files from a newer format version are rejected. Clipboard pastes go through the same validation.
- **No HTML injection.** All user text is rendered as React text nodes; the app never uses `dangerouslySetInnerHTML`.
- **CSV export** prefixes cells that begin with `=`, `+`, `-`, `@`, tab or carriage return so spreadsheets don't execute them as formulas.
- **External links** in the interface use `rel="noopener noreferrer"`. User content cannot create clickable links in v0.1.
- **Dependencies** are pinned via `package-lock.json`. `npm audit` currently reports moderate advisories only in build-time tooling (`glob`/`minimatch` pulled in by the PWA build plugin); they are not shipped to the browser.

## Hardening recommendations for deployers

Serve the build over HTTPS with a Content-Security-Policy such as:

```
default-src 'self'; script-src 'self' 'sha256-<hash of the inline theme script>'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

(`app/index.html` contains one small inline script that applies the saved theme before first paint; allow it by hash or move it to a file if your policy forbids inline scripts.)
