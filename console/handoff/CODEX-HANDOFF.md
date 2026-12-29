# Sanktuary Console: handoff for Codex

Turn the Sanktuary Console prototype into a refined, solid product. Read this file first, then
`research/gemini-findings.md` if it exists (supporting research, see the last section), then the code.

Folder map (everything for this job lives in one folder on the owner's laptop):

| Path | What |
|---|---|
| `README.md` | Index of this folder |
| `CODEX-HANDOFF.md` | This brief |
| `GEMINI-RESEARCH-PROMPT.md` | The prompt the owner runs in Gemini |
| `research/gemini-findings.md` | Where Gemini's answer is saved. May be missing; carry on without it |
| `refs/` | The owner's mood images, sketch and screenshots of the current build |
| `code/` | Clone of the SANKHQBUILD repo, branch `claude/project-thread-4905tf`. The console is in `code/console/` |

Live preview of the current build: https://claude.ai/artifact/4NryLCWaPVXk7eBXgGWcH7 (owner only).
Pull request: https://github.com/brahimaann/sankhqbuild/pull/1

## 1. What this is

Sanktuary is a creative network for an African diaspora collective in the Twin Cities: music (MRND),
a community arts blog (CITIES), a shop, and an internal web OS at https://sanktuary.studio where the
crew runs sessions, projects and photo work.

The Console is a **3D menu operating system front end** for that world. The owner asked for it on
2026-12-29 "instead of the 3D world" (the walkable warehouse HQ in `code/prototypes/`, which stays
as it is). It should feel like an early-2000s game console dashboard crossed with **Y2K futurism**:
chrome, icy blue, glass, light streaks, ringed chrome planets, Winamp-style chrome skins.

It is still open whether the Console becomes the front door of the live OS or a separate portal.
Build it so either works: a standalone static site whose items link out (today), with a clean data
layer that could later be served by the OS.

## 2. What the owner asked for, in order

1. "A 3D OS inspired by" early-2000s console menus "and Y2K futurism". Refs in `refs/ref-*`.
2. "A circular one where they traverse through a 3D loop of the menu, layered and organized."
3. A sketch (`refs/sketch-upright-loop.jpg`): an **upright oval loop on the left**, circles shrinking
   toward the top and bottom, the big selected one mid-left with its **label to the right**
   ("mrnd", "hq"), **SANKTUARY wordmark top right**.
4. "I love the rotational menu" of a 2000s anime fighting game (`refs/ref-rotating-drum-menu.jpeg`)
   "but I want to keep our futuristic Y2K theme." Borrowed **mechanics only**: labels on a turning
   drum, a selection rail across the screen, up/down chevrons, a bottom description bar, a row of
   progress orbs.
5. "I like the draft." Now: make it refined and solid.

## 3. Hard rules

- **Keep the Y2K theme.** Chrome, ice blue, glass. Two themes: Ice (default, bright) and Mercury (night city, violet).
- **No copied IP.** No art, logos, fonts, sounds, button glyphs (no circle/cross/triangle/square), names or
  layouts lifted from PlayStation, Dragon Ball or any game. Mechanics and mood only. All sound stays synthesized or original.
- **Works on iPhone** (the owner mostly uses an iPhone): safe areas, touch, 60 fps target on a recent iPhone, no huge downloads.
- **No money, prices or Ledger** anywhere in the Console. Checkout stays in the Shop on the site.
- **Do not touch** `code/prototypes/` or `code/src/` (the warehouse HQ). Work in `code/console/`.
- Push only to branch `claude/project-thread-4905tf`; PR #1 targets `claude/project-thread-iongl2`. Never push to `main`.
- Show the owner a preview before any big change of direction.
- Plain language in all UI copy: short, sentence case for descriptions, wide capitals only for section and item names.

## 4. Current build (prototype 0.1)

Stack: Vite + TypeScript + vanilla three.js 0.187 (no React). Fonts: Michroma and Syncopate Bold (OFL, self-hosted in `public/fonts`).

```
console/
  index.html     DOM: start gate, wordmark, flash, menu UI, panel
  style.css      all styling (chrome, glass, rail, chevrons, bottom bar, panel)
  main.ts        everything else, ~600 lines (see map below)
  vite.config.ts root = console/, base './', output console/dist
  public/fonts/  michroma.woff2, syncopate-700.woff2
  handoff/       this brief, the Gemini prompt, refs
```

`main.ts` map, top to bottom:

| Block | Does |
|---|---|
| content (`CATS`) | 6 sections (MRND, HQ, CITIES, LIBRARY, SHOP, SYSTEM) with items: `kind` = link, radio, theme, sound, about |
| audio | WebAudio: `tone()`, `sfx` (move, cat, ok, back, boot swell), generative `radio` with 3 stations + AnalyserNode |
| renderer, themes | ACES tone mapping, sky dome shader, PMREM chrome environment rebuilt per theme, colours tweened |
| background | 3 wave ribbon shaders, 2 light-arc tubes, 140 four-point sparkle points, 7 chrome ringed planets |
| icons | `MAKE`: procedural chrome icons (disc, rounded cube, ringed planet, pocket player, heart, gear) |
| wheel | upright loop: icons at angle `i*STEP - spin`, track torus x2, 28 runner beads |
| boot | separate scene: 13x13 instanced "towers of light" rising, star points, core glow; then DOM flash + wordmark |
| layout | `layout()` sets R, wheel x/y, icon scale per aspect (portrait differs) |
| menu state | `cat`, `catGo` (unbounded, so the wheel always spins the short way), `sel[]`, `focus` = cats or items |
| DOM | per-section labels on a drum (rotateX by side), list, rail, chevrons, bottom bar with orbs and description |
| panel | chrome "player shell" with LCD: link (ENTER opens site in new tab), radio with spectrum, theme, sound, about |
| input | keys, swipe, wheel, tap raycast on icons, gamepad polling |
| loop | one `setAnimationLoop`; boot scene until 3.25 s, then menu scene; `placeDom()` projects icons to screen each frame |

Run: `npm ci` at `code/`, then `npx vite console --config console/vite.config.ts`.
Build: `npx vite build --config console/vite.config.ts`. URL flags: `?skip` (no boot), `?theme=ice|mercury`.
Controls: up/down spins the loop, right (or tap) steps into items, Enter opens, left/Esc backs out. Phone: swipe up/down, tap.

Known weak spots:
- One 600-line file; state, render and DOM are tangled.
- `placeDom()` writes styles for every label every frame (layout thrash on phones).
- All items link to the OS root; there are no deep links yet.
- Radio is generative placeholder music, not the Library's real stations.
- No reduced-motion mode, no focus outlines, no screen reader support.
- Icons are simple primitives; the selected icon could carry more detail.
- Boot is ~5 s every visit (skippable by tap); no "seen it" memory.
- Bundle ~615 KB (three.js whole import).
- Untested on real iOS Safari; tested in headless Chromium only.

## 5. The work: from prototype to product

Do these in order. Each step should leave a working build.

### Step 1. Structure (no visible change)
- Split `main.ts` into modules: `content.ts` (data), `audio.ts`, `scene/` (sky, ribbons, planets, sparkles, icons, wheel, boot), `ui/` (labels, list, rail, bar, panel), `input.ts`, `state.ts`, `main.ts` (wiring).
- Move the menu content to `public/content.json` with a typed loader, so the OS can serve it later. Keep the shape: sections, items, kind, url, body, blurb.
- One small state store with events (`cat`, `sel`, `focus`, `state`, `theme`, `sound`); UI and scene subscribe.

### Step 2. Feel
- Spring physics for the wheel spin (velocity + damping), so flicks carry momentum on touch and settle on a section with a soft click.
- Drag the loop directly with a finger (vertical pan rotates it, release snaps), keep swipe as fallback.
- Selected icon: slow turn, subtle bob, brighter halo; items stepping in: icons/labels animate rather than jump.
- Sound: a tiny tick per section passing under the rail during a spin, pitch by speed. Keep everything synthesized.
- Boot: remember a first visit in localStorage; after that, a 1 s short boot. `?boot` forces the long one.

### Step 3. Robust on iPhone
- Cap DPR at 2 and add an adaptive quality step: measure frame time for 2 s, drop to DPR 1.5/1 and fewer sparkles if slow.
- Pause rendering when the tab is hidden; resume cleanly; resume the AudioContext on the next tap (iOS suspends it).
- Only touch label styles when values change; batch DOM writes; use `transform`/`opacity` only.
- `prefers-reduced-motion`: no boot towers, no wheel momentum, fades instead of spins.
- Import only what you use from three where possible; check the bundle; keep first load under ~250 KB gzip.
- Test in real iOS Safari (portrait and landscape) and in the Claude iOS app preview (sandboxed iframe: no `window.open`, links must be plain `<a href>`).

### Step 4. Accessible
- Real focus order and visible focus rings in the Y2K style; `aria-live` region announcing the section and item.
- The menu must be fully usable by keyboard and by VoiceOver (a hidden but real list of buttons mirrors the 3D wheel).
- Contrast: description text and item names must stay readable on both themes.

### Step 5. Real content
- Deep links into the OS: agree a URL scheme with the OS (for example `https://sanktuary.studio/?open=foundry`). Until it exists, keep the root link and note it in `content.json`.
- Library radio: when the OS exposes its Renaissance Radio stations (uploaded tracks), play them in the panel with the same spectrum display; keep the generative stations as a fallback.
- CITIES: optional "latest" line in the bottom bar from the blog feed, if CORS allows.

### Step 6. Polish and ship
- Better chrome icons (still procedural or tiny GLB under 100 KB each), consistent sizes and highlights.
- A small settings memory: theme, sound, last section.
- PWA manifest and icons so it can be added to the iPhone home screen full screen.
- Playwright smoke test: loads with `?skip`, spins, enters, opens a panel, no console errors (headless Chromium + SwiftShader at 960x540 works; 1080p times out).
- Update `console/README.md` and the PR description; post screenshots (laptop + phone, both themes).

## 6. Done means

- Opens in under 2 s on a recent iPhone on Wi-Fi; holds ~60 fps while spinning.
- The upright loop, drum labels, rail, chevrons and bottom bar all behave as described, in both themes, portrait and landscape.
- Keyboard, touch, mouse wheel and gamepad all work; VoiceOver can reach every item.
- No console errors; smoke test passes; build is clean (`tsc --noEmit --strict`).
- Nothing in it is copied from a game.

## 7. Supporting research (Gemini)

The owner runs `GEMINI-RESEARCH-PROMPT.md` in Gemini and saves the answer as
`research/gemini-findings.md` in this folder. Use it for visual references, interaction patterns,
iOS WebGL performance and audio notes. Where it disagrees with this brief, this brief and the
owner's words win; flag the difference in your PR instead of silently choosing.
