# Sanktuary HQ: plan and build-out

The HQ is a photoreal 3D warehouse: the hideout of a private agency for artists, in the back of an industrial building. You step in at the door and move between six focus points (Entrance, War room, Studio, The wall, Rec, Dock). At each one you look around freely in 360°, and green markers show what you can look at closer or use. You look at what the agency is working on, put on the headphones and hear music from the people in the cities, shoot around, play the TV, move crates out to the network, and read the walls. The 2D Sanktuary OS keeps running; the HQ is a door into it, not a replacement.

Played straight and mature, like the rest of the agency narrative. Signal green (#4b9560 / phosphor #7df59b) is reserved for live things: screens, lamps, prompts. Ledger and money stay out.

## Where it lives

- **Code:** `brahimaann/SANKHQBUILD`, separate from `sanktuary-OS`. Own dependencies, own deploys, no risk to the live OS.
- **Build output:** a static folder (`dist/`: the JS plus six pre-rendered 360° views, a few MB in all). It can be served from anywhere.
- **Suggested address:** `hq.sanktuary.studio`, served as static files by the home server (or any static host). The OS stays at `sanktuary.studio`.
- **Link between them:** the HQ links to the OS (desk CRT, `2D OS` button, `2D TERMINAL` on the title). Later the OS can link back from the welcome page.

## Stack (v0.2: focus points, photoreal)

v0.1 was a walkable low-poly world with an avatar. On 2026-12-06 Brahima asked for no walking character and a realistic look instead. v0.2 does that:

| Layer | Choice | Why |
|---|---|---|
| Scene | Built in Blender (`blender/build_real.py`) from CC0 Poly Haven textures and models: red brick, worn concrete, corrugated roof, rusted I-beams, industrial lamps, furniture, crates | Realistic materials and light that a phone could never compute live. |
| Views | Each focus point is rendered in EEVEE as a 360° cube (six 1280 px faces, `blender/render_cubes.py`) | Photoreal at any device speed. A focus point costs about 1 MB. |
| Viewer | Vite + TypeScript + vanilla Three.js r187 (`src/main.ts`, `src/focus.ts`) | Draws the cube around the camera, plus the live screens as 3D planes at the same place as in the render, so the map, ops board, radar, clocks, studio monitor, scoreboard and manifest still move. |
| Moving | Crossfade with a short push-in between focus points | Feels like stepping over, with no character to steer. |
| Audio | Web Audio API, no library | Room tone, ballast hum, the studio heard from across the room, headphones open it up. |
| UI | Plain DOM over the canvas | Markers, panels and the OS window stay crisp and accessible. |

**When Next.js comes in:** only if the HQ becomes the front door of `sanktuary.studio` and needs server-rendered pages for search.

## Zones (what's built, what's next)

What each zone has. In v0.2 the things are seen in the render and used through markers.

| Zone | Where | Built in v0.1 | Next |
|---|---|---|---|
| **War room** | North wall | Screen wall: station map with live links to 7 stations, operations board, radar, station clocks, logo screen. Two rows of green-CRT consoles. Desk CRT opens the live 2D OS. Corkboard of active operations with red string. | Pull operations from the OS (Most Wanted, Open verses, Keep Going). Desk CRT shows the OS in-screen before you sit. |
| **Studio** | West, north | Desk, monitor with live waveform, speakers, pads, mic with pop filter, headphones on a stand, foam, ON AIR sign, couch. Music is heard muffled across the floor and gets louder at the Studio focus point. Headphones open it to full and duck the room. Monitor skips tracks. | Renaissance Radio tracks from the Library (needs CORS, see "Live data"). Station picker on the monitor. 10-second take at the mic posted to Open verses. |
| **The wall** | East, north | Six wheat-pasted posters (torn edges, layered over older pastes). Click to read. | Posters from the public events feed so the wall updates itself. |
| **Rec corner** | East, south | Hoop with a timing meter (streak and best on the LED scoreboard). Heavy bag that swings when hit, hit counter. TV on a crate with a console and a handheld; plays SIGNAL RUN, an original 1-bit game. | Channels on the TV: CITIES reels and team vlogs between rounds. AFRO-ASCII from the OS Extras as a second cartridge. Optional shared leaderboard. |
| **Dock** | West, south | Pallets of Sanktuary crates, a wall of shipping boxes, garment rack (Shop), roll-up door half open to the night, yellow DISPATCH bay. Carry a crate to the bay and it goes out to the next station; the manifest counts them. | Rack shows real pieces (Merakaiya included) and links to each product. Street-team sign-up on the manifest. |
| **Walls and columns** | Everywhere | Stand-in tags (SANK, MRND, MHOTC, CITIES, 612, 651, KEEP GOING, WATER NOT FIRE) and a big green pixel S mural. Click a tag to see who did it. | Real scans of Twin Cities tags and pieces (see "Tag scans"). |

## Controls

- **Look:** drag (mouse or finger), arrow keys or WASD. Wheel to zoom.
- **Look closer or use:** click a green marker (hover shows its name). Esc closes and steps back.
- **Move:** the "→ place" chips in the room, the bar at the bottom, or keys 1 to 6.
- **No WebGL2:** goes straight to the 2D OS.

## Asset pipeline

1. **Textures and models:** Poly Haven (CC0), downloaded into `Desktop\sanktuary-hq\assets\polyhaven` on Brahima's laptop. Posters, tags, the mural, ops cards and signs are drawn in code (`src/textures.ts`) and saved as PNG decals in `assets\decals`.
2. **Build:** `blender/build_real.py` builds `hq-real.blend` (shell, lights, zones, props, cameras `cam_<focus>`).
3. **Render:** `blender/render_cubes.py` (or the same loop run inside the open Blender; headless EEVEE crashes on that laptop) writes `exports/cubes/<focus>/<face>.jpg`. Faces are a bit wider than 90° and the viewer crops the edge.
4. **Ship:** copy the faces to `public/cubes/` and build.
5. **Change a thing:** edit the build script or the .blend, re-render only that focus point.

## Tag scans

1. Photograph tags, throw-ups and stickers straight on, in even light, with permission where it applies.
2. Cut out the background (transparent PNG or WebP), level the contrast.
3. Add to `TAGS` in `src/data.ts` with artist, neighbourhood and link, and set `scanned: true`. Later this list moves to the OS so tags can be added without a deploy.
4. Every slot on the walls is already a marker that credits the artist. Re-render the focus points that see the wall.

## Live data (needs one small change in the OS)

The OS already has public endpoints the HQ can use:

- `GET /api/public/library` → Renaissance Radio tracks (`kind: 'Classic'`, `station`, `audio`)
- `GET /api/public/directory` → public events (for the posters)

They don't send CORS headers, so a page on another address can't read them. One small PR in `sanktuary-OS` adding `Access-Control-Allow-Origin: https://hq.sanktuary.studio` to `/api/public/*` unlocks it. Then build the HQ with `VITE_SANKTUARY_API=https://sanktuary.studio`. Until then the studio plays its own house beat and the posters use stand-ins (dates TBA).

## Phases

1. **v0.1 walkable prototype**: done, kept in git history (avatar, controller, low-poly world).
2. **v0.2 focus points, photoreal**: this build. Six 360° views, live screens, every interaction moved to markers.
3. **Detail pass**: more props (cables, pipes, chairs, clutter), real tag scans, sharper renders (2048 px faces), maybe more focus points (desk close-up, the TV).
4. **Live data**: CORS change in the OS, Library radio, events on the wall, operations from the OS, TV channels.
5. **Launch**: sound pass, phone check, deploy to `hq.sanktuary.studio`, link from the OS welcome page.

## Open questions for Brahima

- Address: `hq.sanktuary.studio`, or should the HQ become the main front door later?
- Which tags and pieces to scan first, and who to ask?
- Shop at the rack: link out to the existing shop (current plan), or browse pieces in the room?
- More focus points wanted (for example close-ups of the desk CRT or the TV)?
