# Codex brief: the Console Atlas (owner, 2026-12-30)

Owner's words: "Go through all of our pages, all of our functions, all of our design assets, and break
it down into some type of HTML where I can look and analyze each one of these things, so I can think of
assets, ideas and functions... ways to implement my own design and have AI implement it. First we have
to look at everything we have right now and everything we're looking to add, and create something
where I can analyze it easily and efficiently."

So: one page that inventories the whole Console, plus a **slot system** so the owner can drop in their
own designs and hand any slot to an AI with a ready-made prompt.

## Order of work

1. Push your local orb commit as it is (`b00f6d6`), then `git pull`. Don't continue the liquid look;
   the radio visual is now sand (`handoff/sand/CODEX-SAND.md`), which comes **after** this atlas.
2. Build the atlas (below). It must not change how the Console looks or behaves.

## What to build

`console/atlas.html` as a second Vite entry (served at `/atlas.html`, also in `dist/`). Same Y2K
chrome/ice style as the Console, readable on a laptop and an iPhone. Plus `npm run atlas`, which
regenerates its data and screenshots.

### Tabs

1. **Screens**: every screen and state. Boot (first and repeat), the menu on each of the 6 sections,
   every item panel, radio player, mini player, System settings, both themes, laptop and iPhone. Each
   card: screenshot (Playwright, reuse `snapshot.mjs`), what it is, the files that draw it, the data it
   reads (`content.json` keys), where its links go (`DEEP-LINKS.md`), status.
2. **Content**: the `content.json` tree as a browsable outline: sections, items, descriptions, links,
   which ones are placeholders or point to unconfirmed URLs.
3. **Functions**: every behaviour and system. Input (keys, touch, drag, gamepad), the wheel spring,
   sound effects (a play button for each), radio and listening, feeds/API calls, URL params (`?skip`,
   `?theme=`...), PWA, reduced motion, accessibility, quality tiers, smoke/CI checks. Each card: what it
   does, file and function name, how to try it, status, known issues.
4. **Design**: every visual ingredient, shown live. Colour tokens (swatches with hex), fonts (specimen +
   licence), 3D section icons (each rendered alone, turning), materials (chrome, glass, etc.), shaders
   (sky, ribbons, sparkles, arcs), the beaded loop, layout numbers (radius, spacing per screen size),
   motion numbers (spring stiffness, timings), sounds, logos and images.
5. **Planned**: everything decided or proposed but not built, each linked to the doc it came from:
   sand visualizer (`handoff/sand/`), event listening and `.viz.json` (`handoff/orb/CODEX-ORB.md`),
   Round 2 items (`CODEX-ROUND-2.md`), design ideas from 2026-12-29 (chrome Adinkra section icons,
   cowrie orbs, a kente-style selection rail, adire glass panels, proverb line, 7-city star map,
   Adinkra boot stamp, merch tie-ins; the talking-drum menu is rejected, leave it out), open fixes (loop
   reads flat on laptop, CITIES list clipped on iPhone, Mute button too big), and the OS dependencies
   (CORS on public APIs, upload pipeline making `.viz.json`, deep links into the desktop).

Every card has: an id, area (MRND, HQ, CITIES, LIBRARY, SHOP, SYSTEM, global), kind, status
(`built`, `placeholder`, `broken`, `planned`, `idea`), source files, and a **notes box** the owner can
type into (saved in localStorage, included in exports). Filters for area/kind/status and a search box.

### Slots: the owner's designs, AI-ready

- `console/design/tokens.json`: colours, fonts, radii, glow, blur, motion timings. Move the hard-coded
  values the Console already uses into it where it's a small change; the Console reads them. Default
  values must reproduce today's look exactly.
- `console/design/slots.json`: every replaceable thing: section icons, orbs, rail, bead materials,
  panel glass, wordmark, background layers, fonts, sounds, boot sequence, copy blocks. Each slot: id,
  kind (`icon-3d`, `icon-2d`, `texture`, `color`, `font`, `sound`, `copy`, `layout`), where it's used,
  current default, accepted formats and sizes (e.g. GLB under 300 KB, PNG/SVG 1024², WAV/MP3 under 2 s),
  and style rules.
- **Drop folder** `console/design/drop/<slot-id>.<ext>`: if a file is there, the Console uses it
  instead of the default. Supported in this pass: 2D icon or glyph (PNG/SVG, shown on a chrome disc or
  extruded from SVG), texture (PNG/JPG), colour/font via tokens, sound (WAV/MP3), copy (JSON). 3D GLB
  icons if cheap. The atlas shows **default vs. your file** side by side for each slot.
- On every slot and every planned card, two buttons:
  - **Copy design brief**: a paste-ready brief for making the asset in an image/3D tool (size, format,
    background, palette from tokens, style rules, what it sits next to).
  - **Copy AI build prompt**: a paste-ready prompt for GPT/Codex: what to change, which slot and files,
    the drop path, constraints (branch, no prices, iPhone 60 fps, reduced motion, no copied IP), and how
    to check it (screenshot + smoke test).
- **Try it in place**: drag an image onto any screenshot or slot preview in the atlas to see it
  dropped into that spot right away (browser-only preview, nothing saved), before making it a real file.
- **Export**: `atlas.json` (all cards, slots, notes) and "Download as Markdown", so the owner can hand
  the whole inventory to a GPT in one file.

## Rules

- Push only to `claude/project-thread-4905tf`. No prices or money anywhere. Nothing copied from other
  apps or games. Don't touch `prototypes/` or `src/`.
- The Console must look identical with an empty drop folder (compare screenshots before and after).
- Keep the atlas data generated from the code and docs where possible (screenshots, content tree,
  tokens, slots, SFX list), so it doesn't go stale; hand-write only descriptions and the Planned list.

## Done means

- `/atlas.html` works on laptop and iPhone; all five tabs filled; filters, search, notes, exports work.
- Every slot has a working default and a working drop-in test (commit one sample override per kind under
  `design/drop-examples/`, not in `drop/`).
- Before/after screenshots show the Console unchanged; type check, smoke test and CI pass.
- A **Gaps and suggestions** tab (or section in Planned): your ranked list of what's broken, missing or
  weak, and ideas worth adding, each with effort (S/M/L) and the slot or card it touches. Same list in
  the PR.
