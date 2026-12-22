# Sanktuary HQ: vision, influences, goal and scope

*Compiled 2026-12-22 from Brahima's messages, uploads and decisions in the 3D HQ thread (2026-12-06 to 2026-12-22). Quotes are Brahima's own words. Typos are kept, and a few are trimmed with "…".*

---

## 1. The one-line idea

A real-time 3D web space that serves as Sanktuary's **digital HQ**. It is a warehouse studio the crew just moved into, in Northeast Minneapolis. Visitors walk around it, click things to use them, and climb up to the loft. It starts almost empty and fills up with the crew's real posters, books, props and footage over time. It is **a portal to the Sanktuary world and a living archive**.

The bigger mission behind it, in Brahima's words:

> "Sanktuary project is a mission directed towards an integrated and interconnected African diaspora."

---

## 2. Brahima's prompts, in order

### The spark (2026-12-06)

> "im seeing 3d immersive sites becoming popular and i think we should swithc sanktuary into that direction like the warroom hideout of a tech art creative secret revolutionary organization studio in the back of some urban warehouse, the different efforts posted on a wall warroom in one corner a studio set up with mic headphones the user can put on a computer with music from the people in the cities a corner with a hoop and punching bag that the user could play with maybe an old tv in the corner with retro games on it like ps2 and a ds, posters on the wall wheat plastered telling people about upcomming events boxes of weight/merchandise to move throughout and distribute throuhg our networks im thinking we can make a 3d space putting the user into the room and able to interact learn play and explore our digital HQ im thinking its in a big ass industrial warehouse big ass lights some on some off soem flickiring graffiti on the walls, it would be cool to get scans of peoples tags and graffitit from around the city and put it in there, find cool ways for us to represent the brand the people and the culture, i want you to help me build out this idea and plan"
>
> "lets build this seperate from our current site"

Attached to this message:
- "Sanktuary HQ - 3D Spatial Architecture Build Plan.pdf"
- "sanktuary-teardown.pdf"
- A Google Doc
- [mromidev/claude-blender-skills](https://github.com/mromidev/claude-blender-skills)
- A tech reference list:
  - Next.js + R3F starters: darkroomengineering/satus, pmndrs/react-three-next, pmndrs/triplex
  - Controls and helpers: pmndrs/ecctrl (WASD, joystick, stairs), pmndrs/drei (`<Html>` for the OS on a CRT, `<Decal>` for scanned graffiti)
  - Polish: react-postprocessing (bloom, grain, CA, dither/scanlines), WebGPU templates
  - Example 3D rooms: nothingnothings/r3f-portfolio, brunosimon/folio-2019
  - Asset tools: gltfjsx, glTF-Transform

### Early direction changes

> "instead of making it with a walk around charecter lets mkae it like the user entered the warehouse and the different areas are focus points they can explore and look at and make it realistic instead of poly ps2" *(2026-12-06)*

> "the space is supposed to feel more real like a 3d realistic in game ui can we make prototypes before we work on a major construction again" *(2026-12-10)*

### Reference sites and the four corners (2026-12-11)

> "https://basement.studio/ basment studio is a perfect example … brand.ivress.co.jp very cool"

He also sent a screen recording of basement.studio and a Lyrical Lemonade screenshot.

> "make the warroom like the warroom of a painter an artist an athlete a scholar in the warehouse"

### Compact and lived-in (2026-12-12)

> "Can we make the ware house a bit more compact there is to much space in the warehouse and it looks like it's from the 50s let's looks at the styling from games like fears of fathom and shit like that the basement studio site was a great example site for spacing and distance and everything is a little to boxy and mechanical looking an we add rugs on the ground papers scattered and some space for Easter eggs and all that"

### The realism critique (2026-12-14)

Brahima pasted a five-part critique. In short:
1. **Boxy geometry and a fidelity mismatch.** Code-built boxes sit next to scanned props. Use beveled Blender meshes and cloth-simulated drop cloths and rugs, and run real cables between things.
2. **Flat, blown-out lighting.** 60–70% of the frame should be near-black, broken by tight warm pools of light:
   - Cut the ambient fill.
   - Use shaded spot cones.
   - Give each corner its own colour temperature: tungsten lamps, blue-white CRTs, signal green for the network.
   - Bloom only on real emitters.
3. **A shell that doesn't look like a real warehouse.** It needs:
   - Mixed brick and a concrete dado.
   - Timber or I-beam columns, trusses, ducts, sprinkler pipes and conduit.
   - A cracked, jointed floor.
   - A window bank or a roll-up shutter.
4. **Pasted-on wall graphics.** Posters should be distressed and wheat-pasted: torn, curled and taped, with brick showing through, layered over older scraps, and tags blended into the mortar.
5. **The map looks out of place.** Option A won: a bolted wall of surplus monitors on Unistrut.

Then the asset rules:

> "Keep props.blend and raw Poly Haven downloads local on Desktop only; do NOT commit .blend or raw source files to Git. Download Poly Haven assets at 1K resolution max (512px for small clutter)… Total committed .glb payload must stay under 10 MB. Push only to branch claude/project-thread-iongl2… never main"

### Reference board PDF and the five zones (2026-12-14/15)

The reference board (14 refs) set the target look as **"photo-textured lo-fi realism", not clean PBR**. The refs:
- Fears to Fathom and PS2 survival horror
- A stack of tagged CRTs glowing signal green
- Dense stairwells covered in posters and tags
- Grainy cyan fluorescent light

Requested from the board:
- A grime lens pass
- A CRT that loops video, with flicker
- An ashtray, a lit joint and smoke
- A clutter atlas: pizza box, cans, lighter, CDs/VHS, burner phone
- Props you can pick up and spin to inspect
- A wall clock on real time
- Taped flyers

The five-zone interaction plan:
- A station map with dossiers
- A merch rack you can pull pieces from
- A live spray wall
- A library of real reads
- A hoop game, breaker switches and a lighter

### The building redesign (2026-12-15)

He sent three isometric cutaway lairs: Strontius lab, Dirty Boxing gym and a Bosozoku hideout.

> "lets redesign the building i don't like the building at all the layout of the corners is decent can we take this inspiration and rebuild our warehouse look at the amount of detail the textures and the layers and levels of the rooms"

> "it doesnt look like poly ps2 photo realidstic like fears of fathom and the other refrences in the vision board pdfs"

He then sent the layout-reset directive. In short:
- Remove every cage, railing, glass divider and half wall.
- Make the room about 14 × 11 m.
- The loft sits only overhead on the south wall.
- Leave a clear 3.5 × 3.5 m shooting lane.
- Give the heavy bag a 1.5 m swing radius, next to a beam.
- Put the merch rack in the painter/shop corner.
- Put the breaker on a clear wall.

The look rules from the same directive:
- Every surface is photo-textured.
- Bloom threshold above 1.2.
- Crushed blacks.
- Dust only in lamp cones.
- Matte court tape.
- A 540–600p buffer with a 4×4 Bayer dither and CA at about 0.002.

### "No vibe" and the move-in reframe (2026-12-15)

> "its still looks boring bland etc how can we turn it up make it look more welcoming it looks super corporate and doesnt look like it has any vibe or real life in side of it … even the warehouse still looks goofy i think its cus it doesnt look like its based of a real warehouse"

He chose **a Northeast Minneapolis arts warehouse** (Northrup King style) as the real building to model.

> "lets start it off like a warehouse studio we just moved into so we can start as minimally as possible and then we will fill it up with content and props, our digital hq, that works as a portal to our world and a living archive, we can start with populating things from our starting point if i make a folder with some posters books and props to start with would that help"

### The board (2026-12-16)

> "Let's remove the war table and keep the board on the wall"

> "make this one big ass screen"

> "can we make this something more valuable to the narrative instead of the parts of the studio"

> "do we need these it kind of clutters the screen" *(about the floating [Go to] labels)*

### Walking is back (2026-12-16)

> "instead of this coould the user be able to walk around the room and look instead of having to click to navigate, they can walk around and click to interact with shit and get up to the loft etc"

> "the user shouldbe able to click with a mouse to interact"

> "can you put up a live display of it so i can see the changes"

---

## 3. Influences

### Reference sites

| Site | What Brahima liked | What we take |
|---|---|---|
| [basement.studio](https://basement.studio) | "a perfect example", the main bar for spacing and distance | One dark, close room with warm pools of light and patches of light on the floor. A static TV wall, a neon wordmark and a hoop with a high-score board. An arcade screen that becomes the menu. Lit shelves of objects that open a side panel. People and a dog in the room. |
| [brand.ivress.co.jp](https://brand.ivress.co.jp) | "very cool" | A black click-to-start screen with sound. The story told in numbered chapters (01/09). |
| [lyricallemonade.com](https://lyricallemonade.com) | screenshot | One bold 3D object as the whole menu. |

### Games and look

- **Fears to Fathom and PS2 survival horror:** small rooms full of real-life clutter, and crunchy, downscaled real photo textures even on simple shapes.
- **"A realistic 3D game with in-game UI":** the interface lives in the room. UI style **B, In-world** was picked: paper cards and screens instead of a HUD.
- **Cutaway lairs** (Strontius lab, Dirty Boxing gym, Bosozoku hideout): detail, layers and levels.
- **The reference board:** tagged CRTs in signal green, poster-covered stairwells, grainy fluorescent light.

### Brand and narrative

- **Secret agency:** a grown-up "Codename: Kids Next Door". Artists are operatives, cities are stations, songs are operations. There is a [narrative one-pager](https://claude.ai/artifact/9y11x2fCVyXpBGg5j88DC3).
- **War room:** a wall of big map screens. This is now the one big screen on the north wall.
- **The seven stations:** Twin Cities, Seattle, Philadelphia, London, Riyadh, Houston, Atlanta.
- **Brand marks:** a pixel S from Brahima's handwriting, signal green `#4B9560`, and the 1-bit OS.
- **The four people the room is for:** the painter, the artist, the athlete and the scholar, each with a corner.
- **Culture:** wheat-pasted event posters, graffiti and tag scans from around the city (credited to the writers), kente and wax-print cloth, the music of the people in the cities.

---

## 4. Goal

Make Sanktuary something you can **step into**, not just browse. The HQ should:
- **Feel real and lived-in**, like a real place you just moved into, not a corporate showroom or a 3D test room.
- **Represent the brand, the people and the culture**, carrying the mission of an integrated, interconnected African diaspora through the seven stations.
- **Be a portal.** Things in the room open the rest of Sanktuary: the OS, CITIES, the Shop, Renaissance Radio and the music, and Shot footage.
- **Be a living archive.** The crew's own posters, books, props, tags and footage fill the room over time, and each one is clickable and tells its story.
- **Be playable**, with the hoop, the heavy bag, the spray wall, the lighter, the breakers, Easter eggs and retro games.

---

## 5. Scope as it stands (2026-12-22)

**Live preview:** https://claude.ai/artifact/DiXp1xenvb3e45yLZoxqEr
**Code:** github.com/brahimaann/SANKHQBUILD, branch `claude/project-thread-iongl2`, folder `prototypes/`

The build is a real-time three.js room (Vite, TypeScript, three r187).

**The building** is a Northeast Minneapolis arts warehouse, about 14 × 11 m with a 5.4 m ceiling:
- Heavy timber posts and girders, and a plank ceiling.
- Red brick with whitewashed lower brick.
- Three tall factory windows with the city at night outside.
- A ribbed roll-up bay door.
- A loft over the south wall, reached by a stair.

**Moving around:** walk with WASD or the arrows, drag to look, click things to use them, click the floor to walk there, and press M for the cutaway map. It is touch friendly.

**The board:** one big map screen with the seven stations, which open their files. Beside it are a dispatch screen (the mission line and operations), a radar, station clocks and the S.

**Day-one state:**
- The sofa with a kente throw, plants and moving boxes.
- A ceiling fan, wall lamps, a red bulb, a green LED strip under the loft and TV glow.
- The corners: scholar (shelves, desk, globe, chalkboard), painter (easel, drop cloth, spray bay), artist (desk, mic, CRT wall, neon S), athlete (hoop game, heavy bag, gym bay) and the merch rack.

**Archive pipeline:** files go in `prototypes/public/a/archive/` and are listed in `a/data/archive.json`. Posters go on the walls, books on the desk and shelf, and props stand as Polaroids. This is waiting on Brahima's folder.

**The old fully dressed room** is still there at `?full`.

### Rules that always apply

- No Ledger, money or prices in the room. Checkout stays external in the Shop.
- The look is photo-textured lo-fi realism with crushed blacks. Bloom only on bulbs, CRTs and neon.
- No artificial partitions. Keep zones open and keep clear lanes.
- Keep the committed .glb payload under 10 MB, at 1K textures at most. Raw and .blend files never go in git.
- Show prototypes before any major build, and update the preview at each working step.

### Still open

- Brahima's folder of posters, books and props to fill the room
- Real tag scans, real event posters and merch photos
- Live data from the OS (needs CORS on the OS feed)
- The retro TV game (SIGNAL RUN) and city music on the radio and headphones
- What goes in the Easter eggs
- People or a pet in the room, like basement.studio
- A public address (hq.sanktuary.studio was suggested)

---

## 6. Links

- Earlier report (Claude Doc), "Influences, goal and scope", 2026-12-14: https://claude.ai/artifact/9xPR1LEnKmNPrRuqiTEzDq
- Narrative one-pager: https://claude.ai/artifact/9y11x2fCVyXpBGg5j88DC3
- v0.2 pre-rendered 360° version (replaced): https://claude.ai/artifact/36Utvx5kkGfNzjkj4ianN6
- Screenshots: `/mnt/project-files/hq/` (move-in/, photo-pass/, building-v2/, previews-2026-12-15/)
