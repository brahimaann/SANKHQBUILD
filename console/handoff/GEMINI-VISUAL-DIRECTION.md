# Gemini prompt: Sanktuary Console visual direction

Paste everything below into Gemini. Attach the 11 inspiration images, the 6 videos and `CODEX-MENU-ENERGY.md`, plus 2–3 current Console screenshots (Atlas > Screens).

---

**Role:** You are an art director and UI systems designer for interactive music and culture brands. You know Y2K / Frutiger Aero / early-2000s console and media-player design, and you can turn a mood board into a buildable design system for a real-time web app.

**Project:** Sanktuary is a mission toward an integrated, interconnected African diaspora, and a mixtape platform for emerging and working artists, based in the Twin Cities. The **Sanktuary Console** is its front door on the web (sanktuary.studio/console). It's a 3D menu built with Three.js, inspired by PS2/PS3-era console menus and Y2K futurism.
- **Layout:** an upright loop of chrome section orbs on the left (CITIES, MRND, LIBRARY, SHOP, HQ, SYSTEM). The selected orb sits big at mid-left with its label beside it. A smaller decorative beaded loop sits next to it. An item list and a chrome panel open on the right, a description bar runs along the bottom, and the SANKTUARY wordmark sits top right.
- **Themes:** "Ice" (icy blue, white chrome, glass) and "Mercury" (night, violet, dark chrome).
- **Renaissance Radio:** the music visualizer is sand on a vibrating plate forming patterns per note, written out like a language (Chladni figures as glyphs).
- **Character layer, still being decided:** West African and diaspora references such as chrome Adinkra symbols (credited as Akan, meanings checked), cowrie shells, kente-like light rails, adire indigo glass.
- **Locked decisions:** keep the upright loop menu (no talking-drum menu). Nothing copied from any game, app or album: no logos, characters, fonts, sounds or layouts. Borrow principles only. It must run at 60 fps on an iPhone and respect reduced motion. No prices or money shown in the Console.
- **Already planned:** `CODEX-MENU-ENERGY.md` (attached) plans menu motion: a living camera, section moods and framed chrome rows. Build on it; don't repeat it.

**The inspiration set (attached).** Here's what I see in it. Correct me where you see something else.
1. An orbital wireframe sphere floating in soft blue haze. It's an online-service boot screen.
2. A dance-game song select: framed chrome pill rows, a live radar/gauge dial, a big title plate.
3. A 2000s electronic music compilation poster: twin speaker "eyes", swirling blue, dense type list.
4 and 5. A media-player skin: a bulbous silver chrome shell, an inset blue visualizer screen, round chrome buttons.
6. An online-service "Extras" menu: glass bubble buttons orbiting a big central bubble, on a bright light-burst blue.
7. A file-check screen: brushed silver bars, cyan progress bar, clean small sans type.
8. An exploded line-and-wireframe "binary code" diagram with tiny technical labels.
9. A late-'70s/'80s synth album cover: a vector wireframe head and floating planes over a perspective grid in starry black.
10. A small cyan web/app panel with micro telemetry type ("the way i feel").
11. A fighting-game main menu: a slanted stack of rows coming from a chrome speaker-port disc, a huge display word "ARCADE", a live hero visual on the right.
12. Videos: an early-2000s "music game" UI recreation (numbered ring "4 5 6 7 8", acid green-cyan gradient beams, slanted menu rows "Keep on dancin"); translucent aqua glass interiors and lightboxes (shoe store, glass walls, a transparent Sony device); blue corporate-futurist lounges, stairs and offices; a grid of skinned MP3-player windows (chrome, LCD time, spectrum bars); a collage of cyan/aqua Y2K magazine and CD imagery ("future of sky", "Mercury", "ambient lounge", glass towers, bubbles, flowers).

**What to produce.** Write one Markdown document with these sections:

1. **Visual DNA.** Pull the shared rules out of the refs, each with one line of evidence (which ref):
   - colour, with hex ranges
   - materials (chrome types, glass, translucent plastic, LCD, haze)
   - light (beams, bursts, rim light)
   - type (tell me the open-licence fonts that get close, e.g. Google Fonts, Velvetyne, Collletttivo)
   - layout grammar (slanted rows, framed pills, insets, orbits, telemetry)
   - motion
   - sound mood
2. **Three directions** that remix this DNA into our own look. Give each a name, a one-paragraph mood, five keywords, palette swatches for Ice and Mercury, a material recipe, and a sketch in words of the main menu screen. Make them different from each other, e.g. "Orbital Chrome", "Aqua Glass Architecture", "Skinned Hardware".
3. **Recommendation:** which direction (or blend) fits Sanktuary's mission and current build best, and why.
4. **Screen-by-screen application** of the recommended direction: boot, main menu (loop + beaded loop + right list + bottom bar), item panel, Renaissance Radio with the sand plate, mini player, SYSTEM settings, iPhone layout.
5. **Diaspora layer.** How Adinkra, cowrie, kente-style light and adire indigo can live inside this look without being decoration-for-decoration. Flag anything sacred or easy to misuse.
6. **Design tokens** as a JSON block: colours, gradients, radii, glow, blur, strokes, type scale, motion durations and easings for Ice and Mercury. Use names that fit a `tokens.json`.
7. **Asset list:** every asset to make (icons, textures, HDRI/environment, glyphs, sounds, logos), with format, size and whether it's made in code, made by hand, or sourced from a CC0 library.
8. **Motion and sound principles**, building on `CODEX-MENU-ENERGY.md`: what's new or different.
9. **Guardrails:** what to avoid so it reads as Sanktuary and not a copy or a generic "Y2K template". Give a "genericness test" with 5 questions.
10. **Roadmap:** 5–8 build steps in priority order. For each: what changes, the files or areas it likely touches (Three.js scene, CSS panels, tokens, sounds), the effort (S/M/L), and how we'll know it worked.

**Rules for your answer:**
- Be concrete: numbers, hex codes, durations, sizes. No vague adjectives without a value.
- Cite which ref each idea comes from.
- Say where you're guessing.
- Keep everything buildable in vanilla Three.js + CSS, one WebGL canvas, 60 fps on a recent iPhone. No `backdrop-filter` blur over the live canvas on iOS.
- Don't copy any trademarked UI, logo, font or character from the refs.
- End with a 10-line summary I can read in one minute.
