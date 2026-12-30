# Codex brief: the Renaissance Radio orb

Read `CODEX-HANDOFF.md` and `CODEX-ROUND-2.md` first; their rules still hold. Then read
`research/gemini-orb.md` if it exists. Where Gemini disagrees with this brief, this brief and the
owner's words win: list the difference in the PR instead of silently choosing.

Finish or commit your current Round 2 work, then `git pull` (this brief and `console/handoff/orb/` were pushed to the branch), before starting this. Push only to
`claude/project-thread-4905tf`.

> **2026-12-30: the look changed to sand.** Read `../sand/CODEX-SAND.md` first. The listening,
> events, `.viz.json`, sync and Phase 1 rules below still apply; the liquid surfaces and modes do not.

## Phase 1 scope (owner, 2026-12-29: read this first, it wins over everything below)

The owner reviewed this brief: strong direction, too much for a first pass. Build only this now.

- **Three modes, not eight.** Levitated star, Twin merge and Ferro bloom. Make them clearly different
  and polished, with liquid morphs between them. The other modes in section 0 and Update 2 are the
  backlog for Phase 2, after the owner signs off on these three.
- **One analysis format: `<track>.viz.json`** as defined in section 0 D. Ignore `.env.json` and
  `.analysis.json` further down; they are older names for the same idea. Live analysis (desktop,
  generative stations) produces the same fields in memory.
- **Song identity.** Seed from the track id only, so each song has a recognisable look (starting mode,
  palette, lobe range, camera). Each playback adds only small variation (timing of mode switches, which
  droplet splits off). This replaces "seed = track id (see Phase 1 scope: small variation per playback only)".
- **Sync is a measured target.** Aim for kicks and snares on the frame they are heard. Measure the
  offset on a laptop and on a real iPhone (debug HUD shows it), expose an offset setting, and report the
  numbers in the PR. Within about 2 frames (33 ms) is acceptable for Phase 1.
- **Cheap physics first.** Damped harmonic deformation of one mesh plus instanced satellite droplets.
  No SDF raymarching, metaballs or transmission until profiling on an iPhone shows there is room; the
  clear-drop refraction stays laptop-only until then.
- **Keep**: event reactions (kick impact, snare ripple, melody stretch, droplet separation), the
  persistent mini-orb while browsing, and the dark-blue liquid glass mixed with chrome ferrofluid as the
  surface.
- **Dependency: the upload pipeline.** The live OS does not produce `.viz.json` yet. For Phase 1, write
  the generator script (`console/tools/viz.mjs` or a Python step), run it by hand on the three test
  tracks, and commit their `.viz.json` with the test page. Hooking it into the OS upload is a separate
  task in the sanktuary-OS repo; list what it needs in the PR, don't build it here.
- An Update 3 (feedback engine) sits at the bottom: Phase 2 except its analytic normals and quality order.
- **Proof**: three contrasting songs (afrobeat groove, slow ballad, hard drop), a 20 s clip of each in
  the PR, debug HUD with measured sync and fps.

## 0. Owner's latest direction (2026-12-29, overrides anything below that conflicts)

Brahima's feedback on the prototypes, in Brahima's own words: "I want it to be reactive to the music, to the exact, not to the hertz of it... very dynamic and lively. It's not bending and shaping itself like the examples are... it looks like it's doing the same shape just over and over again." The ask: make it feel like the old Windows Media Player visualizer (the XP era, not 98): "a lot of different modes... different visuals for different songs, and it never seemed to repeat itself". All of it as **liquid, in the Y2K neo-futurist style**.

Copy the *idea* of that visualizer (many modes, a different look per song, never looping), **not** its presets, names or look. Everything stays original: chrome, glass, ice and mercury liquid.

The prototypes fail on three counts:
- They map a few frequency bands straight onto fixed shapes, so the motion is a canned loop that gets louder or softer.
- Nothing responds to individual musical events.
- There is only one mode.

The real build must fix all three.

**Section 0 and Update 2 (at the bottom) say the same thing; where they differ, section 0 wins.**

### A. React to the music's events, not just its bands
Analyse each track into **musical events and structure**, and drive the liquid from those:
- **Beats and tempo.** Track the BPM and the phase within the beat. Motion locks to the groove. Breathing and spin follow the beat, not a fixed clock.
- **Onsets per instrument.** Detect onsets with spectral flux, split into at least three lanes:
  - **Kick/low:** an impulse that squashes and rebounds the drop.
  - **Snare/clap:** a ring wave travelling across the surface.
  - **Hats/percussion:** surface shimmer and droplet spray.
  - **Vocal/melody notes:** lobes reach and twist with the pitch contour.
- **Pitch and harmony.** Chroma or pitch class drives hue and the lobe count. A chord change makes a visible colour and shape shift.
- **Dynamics.** Loudness (RMS/LUFS-style) sets the overall energy. Brightness (spectral centroid) and noisiness (spectral flatness) set how glassy or spiky the surface is.
- **Structure.** A novelty curve finds section changes (verse, hook, bridge), breaks and silences.
  - **Build-ups** (energy rising over bars): tension. The drop tightens, spins up and grows spikes.
  - **Drops** (an energy jump after a build): release. The drop bursts into several droplets that fly out and re-merge.
  - **Breaks/silence:** calm. It floats as a still glass sphere.
- Every kick and snare must **visibly hit within one frame** of the audio. Lag it on purpose only where it reads as liquid inertia.

### B. Liquid physics, so it never loops
- Model the surface as **damped oscillators on spherical-harmonic modes** (l up to about 8, roughly 40–80 coefficients) plus a light noise layer. Don't use fixed formulas of time.
- Audio events inject energy into modes: kicks into low l, snares into mid l, hats into high l, melody into the l and m that match its pitch. Then the modes ring, interfere and decay on their own.
- That gives real bending and reshaping that never repeats exactly.
- Allow **topology changes** through a cheap trick: satellite droplets (instanced spheres) that split off, orbit and merge back with a neck. Use a metaball or SDF raymarch pass only if it holds 60 fps on iPhone.

### C. Many modes, chosen by the song
Build at least **8 original visual modes**, each a different arrangement of the same liquid. Examples, rename freely:
1. **Levitate:** the acoustic-levitation drop, folding into 2–6 lobed stars on the harmonics.
2. **Ferro bloom:** black chrome ferrofluid spikes that rise with the bass and lie down in quiet parts.
3. **Twin merge:** two drops, clear and blue, circle, neck, merge and split (the microgravity clip).
4. **Ripple pool:** a flattened mercury disc with concentric waves from each snare, seen from above.
5. **Orbit rain:** a ring of small chrome droplets orbiting the core, flung out on hats and pulled in on kicks.
6. **Tendrils:** liquid arms reaching toward the melody and whipping on transients.
7. **Glass breath:** a calm, clear bubble for intros, outros and ballads.
8. **Shatter:** on a drop, the orb bursts into dozens of beads that reform on the next downbeat.

Each mode also sets its own camera move, palette within the Ice/Mercury themes, light streaks, and sparkle and halo accents.

Rules:
- **Different songs look different.** Seed every random choice from the track id, so the same song is always recognisable while two songs never look alike. Pick the starting mode from the song's character (tempo, energy, brightness).
- **Switch modes on section changes** from the novelty curve, with 0.5–1.5 s liquid morphs, never cuts. Keep a short history, so no mode repeats back to back and the same pair never ping-pongs.
- Inside a mode, slowly drift its parameters (seeded), so even a long hook keeps evolving.

### D. Where the analysis comes from (iPhone-safe and exact)
- **Precompute per track on the OS at upload time.** Use a small script: Node with ffmpeg, plus an onset and beat library such as aubio or essentia.js, or a Python step with librosa. Write `<track>.viz.json` containing beats and downbeats, onsets per lane with strength, BPM, a section and novelty curve, and chroma, RMS, centroid and flatness at 60 fps.
- Sync it to `audio.currentTime`. This is exact, works on iOS without `createMediaElementSource`, and lets the visual **anticipate** drops and section changes a few hundred ms early.
- **Live fallback:** where the live analyser is available (desktop, the generative stations), run a lighter real-time version: spectral-flux onsets, beat tracking and a running novelty curve. Playback must never depend on the visual.

### E. Prove it
- A `?debug=1` HUD showing beats, onset lanes, the current mode, the section and the fps.
- A test page that plays **three contrasting tracks** (an afrobeat groove, a slow ballad, a track with a hard drop) and records a 20 s clip of each. The clips must clearly differ. Within each, no 10 s stretch may look like another. Kicks and snares must land on the frame. Put the clips or GIFs in the PR.
- Performance: 60 fps on a recent iPhone in every mode. The adaptive quality step reduces mode counts and droplet numbers first, before mesh detail. Reduced motion: Glass breath mode only, with slow morphs.

Treat `prototypes/radio-orb.html`, `orb-lab/` and `drop-lab/` as **look references only** (surfaces, refraction, the satellite merge, the lobed drop). Their motion is exactly what the owner rejected.

## What the owner asked for

"For the radio, a futuristic 3D liquid floating reactive orb that ripples and waves, dancing to the
music, like a ferrofluid bending and bloating to the music." References: `refs/orb-glass-bubble.jpg`
(clear glass liquid ball), `refs/orb-ferrofluid-spikes.jpg` and `refs/orb-ferrofluid-cones.jpg`
(black ferrofluid spikes).

## Starting point (working prototype)

`orb-lab/` in this folder holds a working test page: `orb.ts` and `index.html`.
Live test (owner only): https://claude.ai/artifact/Y6ztNq2TrU7yygzQfsH4kR

How it works, so you can lift it instead of starting over:
- One `IcosahedronGeometry(1, 72 on phones / 110 on laptops)` with a `MeshPhysicalMaterial`
  (metalness 1, roughness .07, clearcoat 1). `onBeforeCompile` injects `radiusAt(dir)`.
- `radiusAt` = 1 + kick swell + simplex wobble (bass) + fine simplex ripples and travelling rings
  (highs) + ferrofluid cones: 96 spike axes on a Fibonacci sphere, cone falloff `max(0, 1 - angle/0.16)`,
  per-spike jitter, height driven by bass and mids. The spike field rotates slowly (`uSpin`) so cones
  crawl over the surface.
- Normals are rebuilt in the vertex shader from two finite-difference samples.
- A fresnel-only additive glass shell, a halo sprite and a floor glow. Environment built in code (PMREM).
- Audio: AnalyserNode (fftSize 2048) split into bass 30 to 150 Hz, mid 300 to 2000 Hz, high 4 to 12 kHz.
  Fast attack, slow release smoothing, and a simple onset kick when bass jumps by more than 0.08.
- Ice and Mercury themes; drag to turn the orb.
- A LIQUID to FERRO slider (`uFerro` 0 to 1). 0 is clear liquid glass (transmission, big sloshing lobes, no spikes); 1 is black ferrofluid (metal, sharp cones). The owner wants **a mix between the two**: default 0.5, glassy dark-blue liquid with half-height spikes. Keep the blend as a setting, not a user slider, unless the owner asks.

## Build

1. **Where it lives.** Opening Renaissance Radio in LIBRARY shows the orb as the hero of the player
   panel, with the track title, play/pause, previous/next and the station name in the chrome LCD style.
   While a track plays and the user goes back to the menu, the orb shrinks into the mini-player in the
   HUD (a small live orb, about 56 px) and keeps reacting. Tapping the mini orb reopens the player.
2. **One WebGL context.** Do not create a second renderer. Render the orb as its own scene with the
   Console's renderer: full panel when open, a small scissored viewport for the mini-player. Reuse the
   Console's PMREM environment for each theme.
3. **Real audio.** Drive it from the actual Renaissance Radio `<audio>` element (uploaded tracks), via
   one shared AudioContext and `createMediaElementSource`, connected once. The track URLs must be
   same-origin or served with CORS (`crossorigin="anonymous"` plus `Access-Control-Allow-Origin`).
   If analysis is unavailable or iOS returns silence, fall back to a precomputed envelope
   (`<track>.env.json`: bass, mid, high and onset at 30 fps, generated by a small Node script with
   ffmpeg). If neither exists, breathe gently to the BPM if known, else a slow idle. Playback must
   never depend on the visual working.
4. **Feel.** Spikes rise with the bass and lie down in quiet parts; the body swells on kicks; highs
   ripple. Tune from `research/gemini-orb.md`. It should look like liquid, never like a spiky ball
   bouncing. Spikes lag the beat slightly, as real ferrofluid does.
5. **iPhone performance.** Adaptive quality: detail 48/72/110 and spikes 48/96 by device tier and
   measured frame time. Pause the orb when the player and mini-player are hidden or the tab is hidden.
   Keep the Console at about 60 fps while the orb runs.
6. **Accessibility and safety.** Reduced motion: no spikes, a slow breathing swell only. No flashing
   brighter than the guidelines allow (no more than 3 flashes a second). Play/pause and next stay
   reachable by keyboard and VoiceOver; the orb is decorative (`aria-hidden`).
7. **Liquid and ferro mix.** Ship the blend at the owner's chosen value (default 0.5). On weak phones, swap transmission for a cheap fake (fresnel + env tint), because transmission renders the scene twice.
8. **Themes.** Ice: deep navy liquid with icy reflections and a pale glass rim. Mercury: near-black
   liquid with violet reflections.

## Done means

- The orb reacts to real uploaded tracks on a laptop and on an iPhone, and falls back cleanly when analysis fails.
- It runs inside the existing renderer, in the panel and as the mini-player, at about 60 fps on a recent iPhone.
- Reduced motion and theme switching work; no console errors; type check and smoke test pass
  (add a smoke step that opens the radio and checks the orb canvas region is not blank).
- Screenshots (laptop and phone, both themes, playing and idle) in `console/screens/`.
- Nothing copied from other apps or games. No prices or money anywhere.

## Update: clear water drop (Brahima's three video refs)

Brahima sent three clips as refs (stills in `refs/video-*.jpg`): a sound-levitated drop that folds into 3 to 6 lobed stars, two clear/blue water spheres floating in microgravity that touch and merge, and a levitated drop stretching into a peanut and snapping back. Working test: https://claude.ai/artifact/EneshSPGxUfosubqq1BjzZ (source `drop-lab/drop.ts`, one raymarched fragment shader).

What to carry into the Radio orb:
- Real water optics: refract in (IOR 1.33), march to the back face, refract out, so the background flips through the drop like a lens. Blue comes from thickness (Beer-Lambert), not a flat colour. CLEAR to BLUE slider = tint strength.
- Motion vocabulary: sphere at rest; mids stretch it into a peanut; bass grows lobes; brightness of the track picks 3 to 6 lobes (holds each at least 1.6 s, crossfades); kicks sometimes pull a small satellite droplet in to merge through a liquid neck (smooth union), then fling it back out.
- This sits beside the liquid-ferro Blend in ORB-LEVITATED-DROP.md. Brahima picks which one ships; until then build the motion so either surface can wear it.
- Perf: full-screen raymarch is fine on laptop; on phones render the drop to a half-res target sized to its bounding box.

## Update 2: alive, never the same twice (owner, 2026-12-29; section 0 wins where they differ)

The owner's words: "I want it to be reactive to the music, to the exact, not to the hertz of it. I want it
to be very dynamic and lively. It's not bending and shaping itself like the examples are. It looks like
it's doing the same shape just over and over again. Like the old Microsoft visualizer [Windows Media Player,
2000s era]. It had a lot of different modes, a lot of different visuals for different songs, and it never
seemed to repeat itself. I want it like that, but with the liquid in the Y2K neo-futuristic form."

What is wrong with both current tests: they map three smoothed band levels (bass/mid/high) onto a few
fixed knobs, plus `sin(t)` drift. So every song makes the same three shapes. Fix the cause, not the tuning.

### 1. React to musical events, not band levels

Build a small analysis layer (`console/radio/listen.ts`) that turns audio into **events** and
**features**, each frame:
- **Onsets per band** from spectral flux (positive change between frames, adaptive threshold = median of
  the last ~1 s + margin): kick (40 to 120 Hz), snare/clap (150 to 400 Hz body + 2 to 5 kHz crack), hats
  (6 to 12 kHz), plus a full-band onset for anything else.
- **Beat grid**: tempo and phase from onset autocorrelation (or precomputed beats, see 4). Expose
  `beat`, `bar` (4 beats), `phrase` (8 or 16 bars) and phase 0..1 so motion can land exactly on the beat.
- **Sections**: an energy/timbre novelty curve; a big jump = new section (drop, chorus, breakdown).
- **Features**: loudness (RMS, dB), brightness (spectral centroid), noisiness (flatness), chroma
  (12 pitch classes, dominant note), and sustained-vs-percussive balance.
- Compensate latency: schedule visual hits against `audioCtx.outputLatency`/`baseLatency` so a kick
  hits on screen when it is heard, not ~50 ms early or late.
- Meyda or essentia.js may be used if small enough; otherwise write it (flux, centroid, chroma are a
  few dozen lines each).

### 2. Motion comes from physics hit by events, never from a clock

- Represent the liquid shape as a set of modes (spherical-harmonic or lobe coefficients, stretch axis,
  satellite droplets), each a damped spring. **Events inject impulses**; the liquid then rings and
  settles on its own. No shape is driven by `sin(time)` as its main motion.
- Event to motion (starting map, then vary it per mode):
  - kick: squash-and-rebound of the whole body, a pressure wave across the surface
  - snare/clap: the drop pinches, buds off a droplet, or a ring ripple travels pole to pole
  - hats: fine shiver, tiny beads skitter over the surface
  - sustained notes/pads: slow stretch held as long as the note lasts
  - melody/chroma: which lobe or direction the drop leans toward (note → angle), so a melody visibly
    "walks" around the drop
  - loudness: overall energy and size; silence: the drop calms to a perfect sphere
  - section change: a big event (splash, split into several drops, inside-out bloom) and a mode change
- Randomize per hit within limits (which axis, which lobe, how hard), seeded, so two identical kicks
  never make an identical dent.

### 3. Modes, like a 2000s media-player visualizer (borrow the idea only, copy no preset or look)

Build **at least 8 modes**, all liquid, all in our Y2K chrome / icy blue / Mercury world. Each mode
has its own shape behaviour, camera move, lighting/env tint and composition. Starting list:
1. **Levitated star**: harmonic lobes 2 to 7 chosen by the music (the video refs).
2. **Twin merge**: 2 to 4 droplets orbit on the beat and merge through liquid necks on kicks.
3. **Ferro crown**: glossy ferrofluid cones rise on bass and fall in quiet parts.
4. **Splash crown**: on kicks the drop slams down into a liquid floor, throws a crown of beads, re-forms.
5. **Mirror pool**: the drop floats over a liquid floor; every hit sends rings across the pool and the
   reflection wobbles.
6. **Chrome rain**: on section changes the drop shatters into dozens of droplets that swarm to the
   rhythm, then pull back together.
7. **Torus warp**: the drop opens into a ring/torus and twists with the melody.
8. **Lens dive**: the camera goes inside the drop; the Y2K skyline/environment refracts around it.
Optional extras: stretched ribbon, double helix of beads, frozen ice shell cracking on drops.

Rules for modes:
- **Every mode has parameters** (lobe range, viscosity, spring stiffness, palette, camera path, droplet
  count). On each entry they are randomised within tasteful bounds from a seed = track id (see Phase 1 scope: small variation per playback only),
  so the same mode never looks the same twice.
- **The song picks the family**: tempo, energy, brightness and percussiveness bias which modes are
  likely (fast and bright → splash crown, chrome rain; slow and warm → levitated star, mirror pool).
  Different songs should visibly get different visuals.
- **Change on the music**: switch at a section change or a phrase boundary (every 8 to 32 bars), never
  mid-phrase and never on a timer alone. Avoid the last 3 modes used.
- **Transitions are liquid**: all modes share one signed-distance field (or one mesh), so a change is a
  morph (blend the two fields over 1 to 2 beats), never a cut or a fade to black.
- Keep a "lock mode" setting for the owner to hold one mode while testing (`?mode=3`), and `?seed=` to
  reproduce a look.

### 4. Precomputed analysis for real tracks

Uploaded tracks get a sidecar `<track>.analysis.json` made by a Node script with ffmpeg (aubio or
essentia if available): beat times, downbeats, onsets per band, section boundaries, loudness and
brightness curves at 30 fps. When present, it is the source of truth for beats and sections (live
analysis still adds the fine detail). This is also the iOS fallback when live analysis returns silence.

### 5. Surface

Both test surfaces (the clear water drop and the Blend) stay valid; the owner picks. Build the motion
and mode system so the surface is a setting. Water optics from the clear drop test (refraction, thickness
tint) are the baseline on laptops.

### Done means (adds to the list above)

- Test with at least three contrasting tracks (e.g. a slow ballad, a hard rap beat, a bright dance
  track). Record a 60 s screen capture of each into `console/screens/orb/`: they must look clearly
  different from each other.
- Over 3 minutes of one song, no shape or composition visibly loops.
- Kicks and snares visibly land on the frame they are heard (check against the capture's audio).
- Silence → calm sphere; drop/chorus → a big change.
- iPhone still holds about 60 fps (cheaper modes or fewer droplets on weak phones), reduced motion still
  gives a calm breathing drop, no more than 3 flashes a second.

## Update 3: Combinatorial WMP-style Feedback Engine (approved plan, 2026-12-29)

**Phase 2 for the 8+ modes recipe set and the feedback aura layer: build them only after the 3 Phase 1 modes pass the song tests and iPhone profiling. The analytic normals and the adaptive quality order can be used in Phase 1 now.** (Seeding: Phase 1 scope wins, track id only plus small per-play variation.)

To achieve 8+ genuinely distinct, non-repeating modes at **60 fps on iPhone** without coding 8 heavy separate 3D scenes, implement the visualizer as a **two-layer combinatorial engine** inspired by Windows Media Player (*Battery* / *Alchemy*) and *MilkDrop* (documented in `research/gemini-orb.md` §8):

1. **Data-Driven `LiquidRecipe` Presets (1 Pipeline → 8+ Modes + Infinite Song Variations):**
   - Represent every mode as a typed parameter struct (`LiquidRecipe`) combining orthogonal axes: `harmonicOrder` (2–6), `ferroSpikeMix` (0–1), `poleClusterCount` (1–3), `dropletCount` (0–48), `dropletBehavior` (`orbit | twinMerge | shatterBurst | tendrilWhip | none`), `surface` (`clearWater | liquidGlass | mercuryChrome | blackFerro`), `cameraOrbitPreset`, `warpType` (`radialBurst | vortexSwirl | concentricWave | pinchTunnel | horizonStreak | kaleidoFold`), `feedbackDecay` (0.86–0.96), `kickWarpImpulse`, `snareRingImpulse`, `paletteShiftSpeed`, and `auraOpacity`.
   - **Zero shader recompiles on mode change:** switching modes on a section/phrase boundary smoothly interpolates `recipeA → recipeB` over `0.5–1.5 s` (1–2 beats), crossfading warp weights inside one shared shader.
   - Seed parameter offsets from `hash(trackId + playCount)` so two songs never look alike and no 10-second stretch loops.
2. **Layer 2 — Half-Res Ping-Pong Liquid Aura (`A ↔ B` Feedback FBO behind the 3D Orb):**
   - Allocate a small **`256×256` (iPhone) / `384×384` (Pro/Desktop)** `WebGLRenderTarget` pair (`LinearFilter`, `HalfFloatType` with `UnsignedByteType` fallback) costing **< 0.6 ms/frame**.
   - Each frame: warp the previous aura buffer with the active coordinate warp (driven by kick/snare/melody impulses), decay (`0.86–0.96`), inject the orb's live rim/silhouette + droplet bursts, and colorize via a **1D Ice/Mercury Palette LUT** that shifts smoothly on chroma/chord changes.
   - **Balanced Y2K Dynamics:** Keep the aura subtle and glassy during verses/intros (`auraOpacity 0.12–0.30`) and let it bloom into bold radial/vortex liquid bursts (`auraOpacity 0.55–0.85`) on drops and hooks—always obeying WCAG 2.3.1 (`≤ 12%` luminance boost on kicks, `< 3 flashes/sec`).
3. **iPhone Performance & Reduced Motion:**
   - Replace 3-sample finite-difference vertex normals with **single-pass analytic surface gradients** (`research/gemini-orb.md` §2) and add `dFdx`/`dFdy` normal-variance roughness AA.
   - Adaptive quality order if frame time > 20 ms: (1) halve aura FBO / disable aura pass, (2) reduce satellite droplets and active harmonic modes, (3) step down DPR (`2 → 1.5`), before lowering mesh detail.
   - `prefers-reduced-motion: reduce`: lock to *Glass breath* (`auraOpacity ≤ 0.10`, zero feedback warp impulses, slow `0.15 Hz` breath).
   - Add `warpType` and `auraFboSize` to the `?debug=1` HUD.
