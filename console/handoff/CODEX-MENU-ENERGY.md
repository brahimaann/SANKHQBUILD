# Codex brief: lively menu energy & staging

Read `CODEX-HANDOFF.md`, `CODEX-ROUND-2.md` and `research/gemini-findings.md` first; their rules still hold (vanilla TypeScript + Three.js, one WebGLRenderer, 60 fps on iPhone, no React, no `backdrop-filter: blur()` over the live canvas on iOS, WCAG 2.1 contrast and `prefers-reduced-motion`). Push only to `claude/project-thread-4905tf`.

## 0. Owner's direction (2026-12-31)

Brahima wants the main Console menu to feel **far more lively, kinetic and welcoming**—inspired by the energy and spatial staging of the **Dragon Ball Z: Budokai Tenkaichi** main menu, combined with the Y2K/PS2 visual grammar of his reference set (**PlayOnline Viewer** orbital beams & wireframe sphere, **DDR PS2** framed chrome pill rows & live gauge, **Virtua Fighter 4** live right-side visual preview, **WMP XP** beveled chrome hardware, and **Vectorheart** micro-telemetry HUDs).

Borrow the **principles** (living camera, multi-depth parallax, volumetric selection feedback, framed chrome rows, section-driven stage moods, welcoming entry)—**never** copy any game's characters, logos, fonts, sounds or layouts. Everything stays original Sanktuary Y2K chrome, glass, Ice and Mercury.

### What feels static in the current menu (`refs/current-laptop.png`, `refs/current-phone-mercury.png`)
- The camera is locked on a stiff tripod; it doesn't breathe, bank on spin, or push in when entering a section.
- Switching sections (`CITIES` → `MRND` → `LIBRARY` → `SHOP` → `HQ` → `SYSTEM`) doesn't visibly shift the stage's light mood, orbital energy or camera angle.
- The right-side submenu list (`FRONT PAGE / HEART / ESSAYS / VIDEOS`) floats as bare text and plain grey dots over open background, with no chrome pill framing and no live preview of what's inside.
- Flicking the loop spins the icons, but doesn't trigger a rail energy pulse, bokeh flare, or ribbon ripple.

---

## Build: 6 Pillars of Menu Energy

### 1. Living 3D Camera (Tenkaichi-inspired spatial presence)
- **Idle breathing:** Subtle, continuous Lissajous/figure-8 drift (`±0.08` units X/Y, `0.18 Hz` / `0.11 Hz`) plus micro-roll (`±0.6°`) so the scene always feels weightless and alive.
- **Spin banking:** When the upright loop spins (touch drag, flick, arrow keys, wheel), smoothly bank/tilt the camera (`±3°–5°` on Z/Y proportional to angular velocity) and settle back via a critically damped spring (`stiffness: 220`, `damping: 24`).
- **Step-right dolly:** Stepping right from the upright loop into a section's item list smoothly glides the camera forward (`Δz ≈ -0.45`) and pans slightly right (`Δx ≈ +0.25`) over `260 ms` so the user feels like they are *entering* that section; stepping back reverses cleanly.
- **Pointer/gyro parallax (subtle):** On desktop, tiny pointer-driven look-at offset (`±0.12` units). On phone, keep touch drag reserved for the drum (no fighting gestures).

### 2. Section-Driven Stage Moods (Whole Stage Responds)
Give each of the 6 sections its own **stage mood profile** that smoothly lerps over `380–450 ms` whenever the settled section changes:

| Section | Rail & Bokeh Accent (Ice / Mercury) | Ribbon Wave Speed & Amp | Background Signature | Camera Angle Offset |
| :--- | :--- | :--- | :--- | :--- |
| **CITIES** | Bright ice-cyan `#5CC8FF` / Electric violet `#9D6BFF` | Medium-warm (`1.0×`) | Open horizon waves + soft drifting bokeh | Neutral hero (`0°, 0°`) |
| **MRND** | Vivid cobalt `#2E9BFF` / Neon violet `#B47CFF` | Energetic (`1.35×`, taller crest) | Stronger radial beams behind hero icon | Slight upward hero tilt (`+2.5°`) |
| **LIBRARY** | Deep aqua `#38D4FF` / Indigo-cyan `#4CE6FF` | Calm liquid (`0.8×`) | Live mini-orb glow / glass aperture shimmer | Slight close-in (`-0.15 Z`) |
| **SHOP** | Crisp silver-ice `#D6EEFF` / Lavender-chrome `#D6BFFF` | Crisp slow (`0.75×`) | High-contrast metallic glints + subtle floor reflection | Slight left-angle (`-3° Y`) |
| **HQ** | Signal blue `#0070E0` / Cyber cyan `#4CE6FF` | Steady (`0.9×`) | Faint scrolling perspective floor grid fades up (`opacity 0.14`) | Slight elevated look-down (`-2.5° X`) |
| **SYSTEM** | Cool silver `#A8D4FF` / Muted violet `#8B74D6` | Minimal (`0.6×`) | Clean wireframe gyroscope reticle prominent | Centered calibration view |

### 3. Volumetric Selection Burst, Rail Pulse & Gyro Reticle (PlayOnline-inspired)
- **Radial light beams behind hero icon:** Place 1 soft additive-blended radial ray quad (`THREE.AdditiveBlending`, `depthWrite: false`) behind the active loop slot; gently rotate it (`0.08 rad/s`) and swell its scale/opacity (`+25%` over `180 ms`, decay `320 ms`) whenever a new section snaps into focus.
- **Wireframe gyroscope reticle:** Add a thin, translucent counter-rotating orbital ring / hairline reticle around the active hero icon (echoing the PlayOnline sphere wireframe) that aligns smoothly on snap.
- **Selection rail pulse:** Every time `Math.round(drumPos)` crosses an integer boundary (on flick or arrow press), fire a bright **luminous energy packet** that zips left-to-right across the horizontal selection rail in `240 ms` and briefly ripples the nearby horizon ribbon.
- **Bobbing chrome chevrons:** Give the up/down chevrons a subtle `2 px` breathing float and a crisp scale pop (`1.15×`, `120 ms`) when tapped or triggered.

### 4. Framed Y2K Chrome Pill Rows & Live Preview Window (DDR + Virtua Fighter-inspired)
- **Upgrade the right-side item list:** Replace bare floating text and plain dots with **sleek, translucent Y2K glass-chrome pill rows** (semi-opaque gradient tint + crisp `1 px` specular top edge + glowing status orb on the left; **no** CSS `backdrop-filter: blur()` over the live WebGL canvas on iOS).
- **Active row emphasis:** The focused item pill expands slightly (`scale 1.03`, `translateX(6px)`), lights up with a high-contrast inner track and edge pips (passing WCAG 2.1 `≥ 4.5:1` text contrast), and shows its 1-line subtitle cleanly without clipping on 390 px iPhone screens.
- **Live preview window:**
  - *Laptop / wide viewports:* Show a beveled chrome-glass preview card on the right (below or beside the active item list) displaying the active section/item's **live visual** (featured *Heart of the Cities* photo, *The Summer I Missed You* cover, *The Vault* lookbook shot, or the live Renaissance Radio mini-orb), crossfading smoothly (`220 ms`) as selection moves.
  - *Phone viewports:* Keep the layout uncluttered—show a compact `56–64 px` chrome thumbnail/mini-orb badge inside the active pill or bottom glass bar so nothing crowds the upright loop.

### 5. Multi-Depth Ambient Life & Vectorheart Micro-Telemetry
- **Drifting bokeh orbs:** Add 1 `THREE.InstancedMesh` of **16–24 soft radial-glow bokeh discs** drifting gently at mid-background depth with parallax against the camera, tinted by the active section's stage mood.
- **Scrolling perspective floor grid:** Add 1 lightweight procedural grid plane (`ShaderMaterial`, fading smoothly into horizon fog) that subtly fades in on `HQ` / `SYSTEM` (and at very low `0.05` alpha elsewhere) to anchor spatial depth like the *Video Connection* / *DDR* refs.
- **Micro-telemetry accents:** In the top chrome HUD or active pill corner, include crisp, understated live Y2K telemetry (`SECTION 01/06`, live clock, or active track BPM/state when Renaissance Radio is playing) using `tabular-nums` and `font-variant-ligatures: none`.

### 6. Welcoming Entry ("Boot Wake-Up") & Reduced Motion
- **0.9 s welcoming entry:** On initial load (after first paint, zero blocking splash):
  1. Camera glides smoothly forward from `z + 1.4 → baseZ` (`cubic-bezier(0.22, 1, 0.36, 1)`).
  2. The horizontal selection rail ignites left-to-right (`280 ms`).
  3. The upright chrome loop rolls smoothly 1 slot into `CITIES` and fires a gentle rail pulse.
  4. The right-side chrome pill list and bottom glass bar glide in with `40 ms` staggered opacity/translate.
- **Reduced motion (`prefers-reduced-motion: reduce`):**
  - Skip the 0.9 s boot swoop; render settled immediately.
  - Disable idle camera float, spin banking, drifting bokeh motion, radial beam spin, and rail pulses.
  - Keep the **framed chrome pill rows, section color moods (instant/gentle crossfade), and preview cards** so the menu still looks rich, structured, and welcoming without motion.

---

## Performance Budget (iPhone Safari 60 fps)

- **Total added draw calls:** `≤ 5` (1 `InstancedMesh` bokeh, 1 additive radial beam quad, 1 gyro reticle ring, 1 perspective grid plane, 1 rail-pulse quad) — keep total Console scene draw calls **`< 40`**.
- **DOM overlays:** Animate chrome pill rows and preview cards exclusively with `transform: translate3d(...)` and `opacity` (zero layout reads in `requestAnimationFrame`, zero `backdrop-filter: blur()` over the live canvas).
- **Adaptive quality:** If rolling frame time exceeds `20–22 ms`, disable drifting bokeh and radial beam quads first, then step down DPR (`2 → 1.5`), keeping the living camera and crisp chrome pills intact.
- **Photosensitivity (WCAG 2.3.1):** Cap rail pulse and selection burst luminance deltas strictly below 3 flashes/sec; never strobe the background on rapid flicks.

---

## Done means

- **Living motion verified:** Camera visibly breathes on idle, banks smoothly when spinning the upright loop, dollies in when stepping right into a section, and plays the `0.9 s` welcoming boot wake-up on load.
- **Stage moods & volumetric feedback:** Moving across all 6 sections (`CITIES`, `MRND`, `LIBRARY`, `SHOP`, `HQ`, `SYSTEM`) visibly shifts the stage mood, fires a left-to-right rail pulse, and animates the radial hero glow + gyro reticle.
- **Framed chrome pills & previews:** Right-side submenu items sit inside crisp Y2K glass-chrome pills with zero text clipping on 390 px iPhone screens, plus a live preview window on laptop (and compact badge on phone).
- **60 fps & accessible:** Total draw calls `< 40`, holds ~60 fps on iPhone Safari, passes `prefers-reduced-motion` and WCAG 2.1 contrast (`≥ 4.5:1` text / `≥ 3:1` borders), zero console errors, typecheck + smoke tests pass.
- **Visual proof:** Updated laptop and phone screenshots (both Ice and Mercury themes, showing multiple sections + framed pills + preview card) committed in `console/screens/`.
