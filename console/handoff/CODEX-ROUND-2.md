# Codex round 2: make the Console a real Sanktuary product

Paste this to Codex with this folder open:
"Read CODEX-ROUND-2.md and do the work."

---

You already did round 1 (commit `c5f3d15` on `claude/project-thread-4905tf`). Round 2 has three jobs:
1. Fix what round 1 left broken.
2. Close the gaps against the research.
3. Make the Console carry the actual Sanktuary world from the owner's Master Scope.

Read these first, in this order:
1. `research/master-scope-notes.md`: the owner's master plan (summary of the "Sanktuary Os Master Scope" doc). **It defines what the product is for.**
2. `research/gemini-findings.md`: the research. Section "Recommendations for the build" in each part is the checklist.
3. `CODEX-HANDOFF.md`: the round 1 brief. Its hard rules (section 3) still apply in full.

Where these disagree, the owner's words and the Master Scope win, then the handoff, then Gemini. List every disagreement in the PR, don't silently pick.

**Where the Master Scope and later decisions differ, the later decisions win; Stage is retired.** On 2026-11-11 the owner replaced the "Stage" player with a streaming links page (per-album and per-track platform links), and Renaissance Radio now plays the crew's uploaded tracks.

## 0. Before anything
- Run `git status` in `code/`. If round 1 left uncommitted edits (`input.ts`, `scene/layout.ts`, `scene/wheel.ts`, `ui/menu.ts`, `screens/*`), finish or revert them deliberately. Then commit, so you start clean.
- Run `npx tsc --noEmit --strict`, `npx vite build` and `node smoke.mjs` in `code/console/`.
  - **On `c5f3d15` the smoke test fails:** after `ArrowDown`, `.orb[aria-label="HQ"].on` never shows up (15 s timeout). Find the cause and fix the code, not the test, unless the test is wrong.

## 1. Close the research gaps (Gemini checklist)
These are missing or partial in round 1:
- **Audio on iOS.** Set `navigator.audioSession.type` (feature-detect, try/catch).
  - Use `'ambient'` until the user opens the player, then `'playback'`, so it doesn't kill their Spotify the moment they land.
  - Call `ctx.resume()` inside `click`/`touchend` whenever the state is `suspended` or `interrupted`.
  - Suspend on `visibilitychange`.
  - Add separate sfx and ambient buses into the compressor, plus a visible mute in the HUD.
- **WebGL resilience.**
  - Handle `webglcontextlost` and `webglcontextrestored`, with a "Tap to resume" fallback.
  - Pause the loop when hidden.
  - Adaptive pixel ratio: 2 → 1.5 → 1.25 when frames run over 22 ms for more than 1 s.
  - Render on demand, or throttle, when idle and settled.
- **Viewport.** `position: fixed; inset: 0` or `100svh`, never `100dvh`. Debounce `renderer.setSize`.
- **No `backdrop-filter`** over the live canvas. Use tinted glass with 1 px specular borders (palette table in Gemini).
- **Type.** Keep Michroma and Syncopate for names. Add a self-hosted OFL body face (Plus Jakarta Sans or IBM Plex Sans) for descriptions, lists and panel text, at least 15 px on phones.
  - Turn ligatures off on wide caps.
  - Use tabular numbers for player time.
  - Wait for `document.fonts.ready` before measuring.
- **Accessibility.**
  - Canvas `aria-hidden`, and a mirrored DOM `nav` with a roving tabindex as the source of truth.
  - `aria-live` debounced about 180 ms ("CITIES — 3 of 6. …").
  - `aria-current` on the active orb.
  - `prefers-reduced-transparency` and `forced-colors` give opaque panels.
  - Visible `:focus-visible` rings.
  - An in-app Reduced Motion toggle in SYSTEM.
- **Feel.**
  - One spring-driven `drumPos` for every input: stiffness about 300, damping about 28, never lock input.
  - Hold-repeat: 280 ms delay, then every 95–120 ms.
  - Trackpad inertia bucket: about 50 px per step, about 90 ms cooldown.
  - Number keys 1–6 jump to sections.
  - Hit targets at least 44×44.
- **Budget.** First load under 250 KB gzip, under 30 draw calls, `renderer.info.memory` flat across 10 Ice↔Mercury swaps. Put the numbers in the PR.

## 2. Make it Sanktuary (Master Scope)
The Console is the **front door** of the dual-faced platform. Today the sections are generic. Rebuild `public/content.json` so the six sections carry the real world:

| Section | What it holds (from the Master Scope) |
|---|---|
| **CITIES** | The three editorial lines as items: Heart of the Cities, Essays & Manifestos, Field Notes & Grants. Plus the 35mm Lookbook. Show a "latest" line in the bottom bar from the blog feed if CORS allows; otherwise a static fallback. |
| **MRND** | Music and talent. Featured: **Case Study #0, *The Summer I Missed You*** (HIMA × PRODBYMALIK), with the visual triad *stsu*, *fawty flo* and *prettiest still* as items. Talent directory with "Book [Artist]" links. |
| **LIBRARY** | Three parts. (1) **Renaissance Radio**: plays the crew's uploaded tracks and keeps playing while you browse, with lock screen controls through Media Session. (2) **Streaming links**: one entry per album and per track, linking to each platform. (3) **Shelves**. Use the generative stations only as a fallback when no tracks are available. Do not rebuild the old "Stage" player; it is retired. |
| **HQ** | The member Studio OS: one item per OS domain (Files, Studio, Producer, Darkroom, Video, Comms, Label office). Each links into the OS, and sign-in stays on the OS (Clerk). Mark this section "Members". |
| **SHOP** | Capsule drops and **The Vault** (archive of sold-out pieces). Links out only. **No prices, money or checkout in the Console** (hard rule). |
| **SYSTEM** | Theme, sound, reduced motion, about, and a short "What is Sanktuary" page: the flywheel and the 100% master ownership promise, in plain words. |

- Use real copy. Write it short, in plain language, sentence case, no hype. Don't make up facts. Where a fact or URL isn't known, put `"todo": "…"` in the JSON and list it in the PR.
- **Deep links.** The OS repo is checked out read-only at `C:\Users\brahi\Desktop\sanktuary-OS`.
  - Read its routes and use real paths where they exist (`/mrnd`, `/write`, release pages…).
  - Don't edit that repo. Propose any `?open=<app>` scheme it would need in `console/DEEP-LINKS.md`.
- **Renaissance Radio is persistent.** Starting a track in LIBRARY opens a minimizable mini-player in the HUD. It keeps playing the uploaded tracks while the user spins through other sections. Use the Media Session API for lock screen title, art and controls on iOS. Track list and audio URLs come from the OS. Until the OS exposes them, mark them `todo` and fall back to the generative stations.
- **Two audiences.** Public visitors see CITIES, MRND, LIBRARY and SHOP first. Members get HQ. No auth in the Console: HQ items just go to the OS, which handles sign-in.

## 3. Ship it properly
- Add a GitHub Actions workflow that runs `tsc --strict`, the build and `smoke.mjs` for `console/` on every push to this branch. The Master Scope wants tests before merge, not after.
- Extend the smoke test:
  - The mini-player keeps playing across section changes.
  - Mute works.
  - Reduced motion skips the spin.
  - The number-key jump works.
  - No console errors in either theme.
- Refresh `console/screens/` (laptop, phone and landscape, both themes) and `console/README.md`.
- Commit in small, named steps. Push only to `claude/project-thread-4905tf`. Never `main`. Don't touch `code/prototypes/` or `code/src/`. Never delete the owner's content; archive it instead.
- PR description:
  - What changed.
  - Before and after numbers (bundle size, fps estimate, draw calls).
  - The `todo` list of missing facts and URLs.
  - Disagreements between the research and the brief.

## Done means
- Smoke test and CI are green.
- iPhone-safe: audio works with the silent switch on, it survives backgrounding and context loss, and it holds 60 fps.
- Every section shows real Sanktuary content from the Master Scope.
- Renaissance Radio persists across sections, and the streaming links page covers every released album and track.
- VoiceOver and keyboard can reach everything.
- Nothing is copied from a game.

## Where Gemini round 2 disagrees (this brief wins)

`research/gemini-findings-2.md` is useful, but on these points follow this brief, not Gemini:
- **Section layout.** Keep the table in section 2.
  - Streaming links live in **LIBRARY**, with Renaissance Radio and Shelves, not in MRND. MRND links to them.
  - The 35mm Lookbook stays in **CITIES**.
  - **HQ** is the members' OS door.
  - The ethos and manifesto go in **SYSTEM**.
  - "Book [Artist]" goes in **MRND**.
- **SHOP is links out only.** No "Shop checkout embed" (Gemini 7, rec 3). No inline email or SMS capture form in the Console. A "drop alerts" item links to the signup on the site.
- **No new infrastructure or paid tools in this round.** These are the owner's call:
  - Cloudflare R2 mirroring
  - inspect.dev
  - BrowserStack and LambdaTest

  Mention them in the PR as options.
- Everything else in Gemini round 2 is a recommendation, not a requirement. Examples: CITIES as the first slot, the five icon motifs, `<audio>` with precomputed EQ, the manifest JSON contract, the PWA and service worker notes, staying on classic `three`. Adopt what fits, and list what you skipped.

## Renaissance Radio orb

The orb is its own job, after round 2: read **CODEX-ORB.md** (round 3). That brief wins on the orb. `prototypes/radio-orb.html` is an extra sketch of the clear liquid-glass look only; borrow from it if useful, but follow CODEX-ORB.md.
