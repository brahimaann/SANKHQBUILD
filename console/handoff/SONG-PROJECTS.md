# Song projects: scope (decided by Brahima, 2026-12-31)

This brief covers Phase 1 step 2 of CODEX-CORE.md. Build only what is listed here. Anything else goes in PARKED.md.

## Structure
- Each song is one project. There are no folders.
- Find songs by filtering on status and artist.
- An album is an ordered list of finished songs plus a cover. A song can be on an album or not.
- An open verse becomes a song project when a take is picked.

## A song project holds
1. **Versions.** Uploading a new bounce puts it on top, and it plays first. Older versions fold underneath.
2. **Timestamped notes** on a version, for example "0:42 hook comes in late".
3. **Status.** One of: Idea, Recording, Mixing, Mastered, Out.
4. **Credits.** Names and roles only. No splits and no money.
5. **Files.** One drop zone for stems, sessions, lyrics and art, sorted by type.
6. **Cover art,** and playback in the Console player.

## Who can do what
- **Upload:** every signed-in member can upload to any song.
- **Edit** (status, credits, notes, cover, removing files): only people credited on the song, or @-mentioned on it.
- **Visibility:** songs stay private until their status is Out. Then they show publicly in the Console, for example in the Library or on Radio.

## Parked (not built)
- Campaign planning, shot lists, lyric timing, splits and Ledger, release calendar, the Foundry cockpit, A/B compare, loudness analysis, promo cuts.
- Later, maybe: streaming links once a song is Out, and private listening links.

Reuse the server's existing tracks and projects API. Add no new dependencies.
