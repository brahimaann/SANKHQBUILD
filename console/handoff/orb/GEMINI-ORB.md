# Gemini research prompt: the Renaissance Radio orb

How to use: paste everything below the line into Gemini (Deep Research if available) and attach
`refs/orb-*` images. Save the full answer as `research/gemini-orb.md`. Codex reads it from there
(see `CODEX-ORB.md`).

---

I'm building the visual for **Renaissance Radio**, the music player inside the Sanktuary Console: a
Y2K-futurist 3D menu that runs in the browser (three.js r187+, TypeScript, no React) and is used
mostly on iPhone. The radio plays our crew's own uploaded tracks from our server through an HTML
`<audio>` element.

The visual is a **floating liquid-metal orb that behaves like ferrofluid**: glossy black-blue liquid
in a faint clear glass bubble, with sharp cones that stand up and lie down with the bass, a body that
swells on the kick, and ripples on the highs. Look: chrome and ice blue (bright "Ice" theme) or dark
violet night (Mercury theme). A working prototype exists: a displaced icosphere (about 50k to 120k
vertices) on a physical material, normals rebuilt in the vertex shader by finite differences, 96 spike
directions on a Fibonacci sphere with cone falloff, simplex-noise wobble, a fresnel glass shell, and an
AnalyserNode split into bass, mid and high bands with attack/release smoothing and a simple onset kick.

Research and give practical, specific findings a developer can act on:

1. **How real ferrofluid looks and moves.** The Rosensweig (normal-field) instability: spike spacing,
   hexagonal packing, how spikes grow, merge and collapse as the field changes, how the base bulges,
   how light sits on it (black, very glossy, sharp specular lines). Artists and works to study (for
   example ferrofluid sculpture and music videos). Turn this into numbers for a shader: spike count for
   a sphere, cone height vs base width, growth and decay times, how much the spikes should lag the beat.
2. **Real-time techniques compared.** Displaced mesh (our approach) vs signed-distance raymarching vs
   metaballs/marching cubes vs normal-map tricks, for this look on an iPhone. Cost, quality, artifacts
   (normal seams, aliasing on spike tips), and fixes such as analytic normals, tip rounding, and LOD.
   Which gives the best look per millisecond on iPhone Safari, and how to fall back on weak devices.
3. **Making motion feel musical.** Band ranges, perceptual (log/mel) weighting, smoothing and
   attack/release values, beat and onset detection that works on hip-hop, R&B and afrobeats without
   false hits, tempo-synced motion, and how to keep it alive in quiet passages without looking random.
4. **iPhone audio analysis.** `createMediaElementSource` + AnalyserNode with an `<audio>` element on
   iOS Safari: known bugs (silence, CORS needing `Access-Control-Allow-Origin` and `crossorigin`, lock
   screen playback stopping analysis, background tab throttling, Media Session interaction). Our
   earlier research warned that a live spectrum can break iPhone playback: confirm or refute with
   sources, and describe the safest fallback, such as a precomputed per-track envelope file (format,
   frames per second, size, how to generate it on our Node server with ffmpeg or similar).
5. **Materials and light.** Settings for convincing black liquid metal in three.js: metalness,
   roughness, clearcoat, environment maps built in code (no HDR files), iridescence or thin-film for a
   Y2K sheen, a cheap glass shell, and how to avoid the orb looking like plastic.
6. **Safety and accessibility.** Photosensitivity limits (flashes per second, contrast), a
   reduced-motion version that still feels alive, and keeping the play/pause control reachable.
7. **Comparable work.** Music visualizers, album sites and player apps (2018 to now) with liquid or
   ferrofluid visuals in the browser. What each does well and one idea we could adapt. No copying.

Format the answer as Markdown:
- Summary (10 bullets max)
- One section per topic, each ending with "Recommendations for the build" as a numbered list with
  concrete values (numbers, ranges, settings)
- A starter table of shader parameters (name, range, default, what drives it: bass, mid, high, kick)
- Sources (links for every factual claim, grouped by topic)

Keep it concrete. Flag anything uncertain or that you could not verify.
