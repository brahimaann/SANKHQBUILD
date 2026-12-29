# Sanktuary Console

A standalone 3D menu for the Sanktuary network. Deploy the contents of `console/dist` together under any static path over HTTPS.

## Run and verify

From the repository root with Node 24, run the following commands.

```sh
npm ci
cd console
npx vite
```

Stop the server before running the following checks from `console/`. The test starts a temporary production preview. Playwright is installed locally without changing the shared package files.

```sh
npm install --no-save --package-lock=false playwright@1.66.1
npx playwright install chromium
npx tsc --noEmit --strict
npx vite build
node smoke.mjs
node smoke.mjs --screens
```

Screenshots in [screens](screens/) use 960 × 540, 390 × 844 and 844 × 390 Chromium viewports. These do not measure iPhone speed.

## Controls

Tap or press a key to start. Tap again to skip. After the first visit the intro lasts about a second. Use `?boot` for the full intro, `?skip` for immediate access or `?theme=mercury` and `?theme=ice` to preview a skin. Reduced motion skips the intro.

Drag vertically or use the wheel or arrow keys. Right enters a section. Enter opens an item. Left or Escape backs out. Tap a row on touch screens. Tab reaches the section buttons, items and dialog controls. A standard controller uses the directional pad, first face button to confirm and second to go back.

## Content and integration

Edit [public/content.json](public/content.json) to change descriptions and destinations. Keep the section IDs aligned with the builders in scene/icons.ts. The loader fetches the same relative URL at runtime. Each item has a title (t), summary (s), kind and optional body. Links use HTTPS anchors. Tools without confirmed routes open the desktop root. The radio uses the synthesized stations in audio.ts until a Library feed is available.

The shared state in state.ts drives ui/ and scene/. The browser stores theme, menu sound, last section and intro history when local storage is available. Add to Home Screen uses the manifest and touch icon. Network access is required.

## Device checks before release

On an iPhone, test portrait and landscape with the browser bars expanded and collapsed. Time a cold load on Wi-Fi separately from the intro and profile frame times during repeated flicks. Verify audio after switching apps, the VoiceOver section and item order, Home Screen launch and anchor navigation inside the Claude preview. Check a physical controller separately.
