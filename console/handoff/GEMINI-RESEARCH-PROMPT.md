# Gemini research prompt: Sanktuary Console

How to use: paste everything below the line into Gemini (Deep Research if available). You can also
attach the images in `refs/`. Save Gemini's full answer as `research/gemini-findings.md` in this
folder. Codex reads it from there (see `CODEX-HANDOFF.md`, section 7).

---

I am building the **Sanktuary Console**, a 3D menu "operating system" that runs in the web browser
(three.js + TypeScript, no React). It is the front end for a creative collective: music, an arts
blog, a shop and an internal web OS. Most users open it on an iPhone.

The design is a **Y2K futurism** take on early-2000s game console dashboards: chrome, icy blue,
glass, light streaks, ringed chrome planets, Winamp-style chrome skins, a dark "night city" theme
with violet light. The main menu is an **upright 3D loop on the left of the screen**: section icons
ride the loop, the selected one sits large in the middle with its name to the right, the others
shrink as they turn away over the top and bottom. Section names sit on a **turning drum** (they tip
back as they roll away), a **glowing selection rail** crosses the screen through the selected
section, there are **up/down chevrons**, and a **bottom glass bar** shows one orb per section and a
description of the selection. Stepping right enters a section's items; Enter opens a chrome
"player shell" panel.

Research the following and give me practical, specific findings a developer can act on. We must
not copy any company's art, logos, sounds, fonts, button symbols or trademarks; I want principles,
patterns and original directions, not assets.

1. **Y2K futurism visual language.** What defines it (chrome, ice blue, glass, blobs, light
   streaks, sparkles, techno-organic shapes, Frutiger Aero overlap)? Key designers, studios, ads,
   music packaging and interfaces from roughly 1997 to 2005 worth studying, and where to find good
   image archives. Give a concrete palette (hex values) for a bright "Ice" theme and a dark
   "Mercury" theme, and lighting/material notes for rendering convincing chrome and glass in
   three.js (environment maps, roughness, clearcoat, iridescence, fresnel, tone mapping).
2. **Menu interaction patterns from 2000s consoles and games.** How rotating carousel, drum and
   cross-bar menus work: spacing, scale falloff, timing curves, how long a spin takes, momentum,
   sound feedback, how the selected item is emphasised, how they stay readable at TV distance.
   What makes them feel good, and what makes them frustrating. How to adapt them to touch (flick,
   drag, snap) and to keyboard, mouse wheel and gamepad.
3. **Typography.** Free, open-licence (OFL) typefaces with a Y2K / techno / wide-extended feel
   for headings, and a readable partner for body text on phones. Note any that need ligatures off.
4. **Sound design.** How to make UI sounds (move, select, back, spin ticks, boot swell) and an
   ambient bed with the Web Audio API only, no sample files: synthesis recipes, envelopes,
   frequencies, mixing levels, and iOS Safari autoplay/AudioContext rules.
5. **Performance on iPhone.** three.js and WebGL best practice for iOS Safari in 2025/2026:
   device pixel ratio, draw calls, transparent and additive materials, PMREM environment maps,
   instancing, adaptive quality, pausing when hidden, memory limits, and mixing DOM text over a
   canvas without layout thrash. Include known Safari bugs and workarounds.
6. **Accessibility for 3D menus.** How to make a canvas-based menu usable with VoiceOver and
   keyboard (mirrored DOM, aria-live, focus), reduced-motion alternatives, contrast on glossy backgrounds.
7. **Comparable modern work.** Websites, apps or games (2018 to now) that revive Y2K or console-menu
   aesthetics well in the browser. For each: what they do well and one idea we could adapt.

Format the answer as Markdown with these headings:
- Summary (10 bullet points max, the most useful findings)
- One section per topic above, each ending with "Recommendations for the build" as a short numbered list
- Palette table (Ice and Mercury, with hex values and where each colour is used)
- Sources (links for every factual claim, grouped by topic)

Keep it concrete: numbers, settings, code-level hints. Flag anything uncertain or that you could not verify.
