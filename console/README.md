# Sanktuary Console

A static front door for Sanktuary. First visits start in CITIES. Returning visitors pick up at their last section. Sign-in stays on the Studio OS.

## Menu materials and artwork

Ice uses brushed silver, Mercury uses gunmetal. Both share recessed indigo displays, woven light accents and a shell bead arc. Tune the palette in design/tokens.json, the hardware surfaces in energy.css and the procedural silhouettes in scene/icons.ts and scene/beads.ts. Link panels reuse the selected artwork and show the destination before navigation.

Run `node energy.mjs` after building to check phone row fit and capture both themes, including the link reader. Run `node energy-motion.mjs` separately for animation and draw calls.

## Run

From the repo root with Node 24, run `npm ci`, then `cd console` and `npx vite`. For a production preview, run the checks below from console and then `npx vite preview`.

```sh
npm install --no-save --package-lock=false playwright@1.66.1
npx playwright install chromium
npx tsc --noEmit --strict
npx vite build
node budget.mjs
node smoke.mjs
```

The workflow runs these checks on branch pushes. Run `node smoke.mjs --screens` to record [both themes and the city intro](screens/). Run `node metrics.mjs` separately for six draw counts, a 20-frame software-rendered sample and ten theme swaps. Its instrumented build stays outside dist. SwiftShader is a regression check, not a phone performance measurement.

## Controls

- Tap to begin. Tap again to skip the city. Use `?boot` for a full replay, `?skip` to open directly or `?theme=mercury` for the night theme. Reduced motion bypasses the city.
- Drag the wheel, swipe, use the arrow keys, scroll, or use the directional pad. Right enters the list. Enter opens. Left or Escape goes back. Tab reaches the accessible section menu and player controls.
- Keys 1–6 select CITIES, MRND, LIBRARY, SHOP, HQ and SYSTEM. Tap a row to open it. In Library, Play starts the radio and Minimize keeps it in the HUD. Mute affects all output. System sound controls the menu.
- On iPhone use Safari’s Share menu and Add to Home Screen. Use `?debug=1` to see frame rate, resolution, draw calls, renderer memory and audio status during device testing.

## Publishing and data

Deploy dist together over HTTPS. On sanktuary.studio the Console uses the public feeds directly. For another origin, run `node snapshot.mjs` after building to include public metadata from the OS. Rebuild and refresh that snapshot when releases change. The script never copies audio. Without a snapshot, a separate origin uses public/content.json and synthesized preview stations. See [integration notes](DEEP-LINKS.md).

One HTML audio element plays uploads. A Web Audio analyser reads a copy where captureStream is supported. On browsers without it the real-track meter remains at baseline pending OS peak data. The synthesized preview has its own analyser. A network connection is required.

## Release checks

On physical iPhone Safari and Home Screen, time a cold start and flick through both themes while watching the debug display. Check rotation with safe areas, reduced motion, reduced transparency and VoiceOver. With an uploaded track, test the silent switch, lock-screen controls, automatic advance, interruption and return from another app. Check plain links in the Claude iOS preview and test a hardware controller. Chromium cannot certify these checks.

## Menu stage

The existing city intro leads straight into a 900 ms welcome. Use `?skip` to jump to the menu. A fresh session arrives at CITIES. Returning visitors keep their last section. Arrows or a vertical flick spin the wheel. Right moves into the list and Left backs out.

The six light profiles and camera rig live in `scene/stage.ts`. The stage adds four WebGL draws. The rail packet is a composited DOM animation. Slow frames shed the rays and bokeh before lowering DPR. With reduced motion the scene settles immediately, including when the preference changes while browsing.

The monitor uses the CITIES Vol. 1 cover from the site's public magazine, a 96 px copy of the existing radio surface, and original animated symbols for destinations without confirmed art. It never starts playback. The preview moves into the footer on portrait and short landscape screens.

Run `node energy-motion.mjs` for fixed-step camera, draw count, color and reduced-motion checks. After building, run `node energy.mjs` to exercise phone rows and save 26 screen references. Test actual frame pacing and screen-reader focus on an iPhone before release.
