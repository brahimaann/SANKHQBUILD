# Sanktuary Console

Run `npm ci` at the repository root. From `console/`, use `npx vite` for development or `npx vite build` and `npx vite preview` for the production preview. Serve the contents of `dist/` at `/console/`. The home server supplies the public directory and Radio library. Local preview uses the built-in stations.

Use 1–3 for Cities, Library and System. Up and down spin the wheel. Right enters the list, Enter opens a panel and Escape returns. Use `?skip&theme=ice` or `?skip&theme=mercury` to preview a theme directly.

## Verification

Install the test browser as in `../.github/workflows/console.yml`. From this folder run the following commands.

```sh
npx tsc --noEmit --strict
npx vite build
node budget.mjs
node smoke.mjs
```

The Phase 0 comparisons are in `screens/core-*.png`. Older images document the archived menu. See [PARKED.md](PARKED.md) for the backlog.
