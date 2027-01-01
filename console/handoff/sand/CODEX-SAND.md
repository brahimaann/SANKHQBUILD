# Codex brief: Renaissance Radio as sand (owner, 2026-12-30)

Owner's words: "I want to make the visualizer the sand reacting to the sound waves in a hypnotic way
like it's a language." Ref: an Instagram clip (stills in `refs/video-sand-glyphs.jpg`) where sand on a
vibrating plate forms symmetric figures per note of a song, and the figures are cut out and arranged
into a tiled glyph alphabet.

This **replaces the liquid orb's look**. Everything in `../orb/CODEX-ORB.md` about *how it listens*
still holds: Phase 1 scope, `.viz.json`, events (kick, snare, hats, melody, sections), song identity,
measured sync, mini player in the HUD, reduced motion, iPhone 60 fps. Only the surface changes: the
liquid modes become sand behaviours.

## Working test
https://claude.ai/artifact/XVsC12V4bgHJxetDiDW5pv (source `lab/sand.ts`, Canvas 2D, no three.js).
- 22k (phone) / 42k (laptop) grains on a square plate. The plate's figure is a Chladni pattern:
  `f = sin(nπu)·sin(mπv) + s·sin(mπu)·sin(nπv)`. Grains walk downhill on f² toward the still lines and
  jitter in proportion to |f| (moving parts of the plate throw them off).
- The dominant note (pitch class, must hold ~0.18 s) picks the figure; louder passages pick busier
  figures; figures crossfade over ~1 s so the sand flows from one to the next.
- Kicks throw a third of the grains, which then resettle.
- **The language**: each figure that settles for 1.4 s is written as a small glyph into a strip under
  the plate, so the song leaves a line of script behind it.

## Build (Phase 1)
1. Move the grains to the GPU (ping-pong float texture or transform feedback) so phones can run
   60k+ grains; keep the Canvas 2D path as fallback.
2. Notes → figures from `.viz.json` chroma (not the FFT peak) so it's exact; the song's key seeds which
   figure set it uses, so each song writes its own "alphabet".
3. Events: kick = throw + resettle; snare = a ring of grains jumps outward from the centre; hats = fine
   surface shimmer; sections = the plate rotates 45° or changes shape (square → circle → hexagon);
   silence = sand lies still.
4. The script strip: glyphs become the song's record. Keep the last line on screen; on track end, show
   the whole song as a grid of glyphs (like the tiled arrangement in the ref) that can be saved as an
   image. Same song → same glyphs.
5. Y2K: icy-white grains on a dark glass plate with a chrome rim (Ice); violet-white on black (Mercury).
   Subtle glow, grain stays crisp; no bloom wash.
6. Mini player: the plate shrinks to a ~56 px glyph square in the HUD and keeps moving.

Done means: the three contrasting songs from the orb brief each leave a visibly different glyph line;
sync measured; iPhone 60 fps; reduced motion = slow settling, no throws.
