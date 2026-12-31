# Parked work

Start with the matching tree at `archive/full-2026-12-31` for a runnable historical version. Paths below are relative to `console/`. Archived tools depend on their old neighbors and are excluded from the production build.

| What | Where | Why |
| --- | --- | --- |
| Atlas, loop viewer and captures | `archive/atlas/`, `archive/atlas*.html`, `archive/public/atlas/` | The asset catalog is outside the core jobs. |
| Design slots and overrides | `archive/design/` | The active menu uses its original fixed defaults. |
| Energy styles and test tools | `archive/energy.css`, `archive/energy.mjs`, `archive/energy-motion.mjs` | Menu styling now lives in style.css. The smoke test covers navigation. |
| Liquid lab, orb, listener, analysis and recording scripts | `archive/radio/` | Radio uses its existing audio analyser directly. |
| Sand lab | `handoff/sand/` | Reference only, outside the build. |
| MRND, roster, shop, HQ desktop, Write, Shelves and background information | `archive/public/content.json`, `archive/DEEP-LINKS.md` and the tagged Console sources | Keep public magazine and gallery links, Radio and existing accessibility and playback controls until the core panels ship. |
| Previous runbook and static export | `archive/README.md`, `archive/snapshot.mjs` | The Console will run on the same origin as its API. |
| Pool, Ledger, Darkroom, video editor, Nodes, Canvas, ops board, People's Story, games and emulator | Existing OS and historical repos, unchanged | No current core job needs these in the Console. |

Song projects currently cover creation, status and artist filters, credits and edit access. Versions, notes, file uploads and cover art are available inside a song. Albums and continuous playback are available in Library. Open Verses accepts public posts and takes. Crew picks become Idea projects.

- Songs · Campaigns, shot lists, lyric timing, splits, Ledger, release calendar, Foundry, A/B comparison, loudness, promo cuts, streaming links and private listening links are outside this pass.
- Open Verses · Due dates, slot claiming, notifications and voting stay parked.
- Files · Editors, moodboards, notes, share links and RAW pairing stay parked.
- Gallery and CITIES · Likes, comments, photo albums, newsletter and new magazine issues stay parked.
