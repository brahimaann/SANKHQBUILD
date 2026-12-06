# Sanktuary HQ: plan and build-out

The HQ is a walkable 3D warehouse: the hideout of a private agency for artists, in the back of an industrial building. You walk in, look at what the agency is working on, put on the headphones and hear music from the people in the cities, shoot around, play the TV, move crates out to the network, and read the walls. The 2D Sanktuary OS keeps running; the HQ is a door into it, not a replacement.

Played straight and mature, like the rest of the agency narrative. Signal green (#4b9560 / phosphor #7df59b) is reserved for live things: screens, lamps, prompts. Ledger and money stay out.

## Where it lives

- **Code:** `brahimaann/SANKHQBUILD`, separate from `sanktuary-OS`. Own dependencies, own deploys, no risk to the live OS.
- **Build output:** a static folder (`dist/`, ~160 KB of JS gzipped, no downloaded textures yet). It can be served from anywhere.
- **Suggested address:** `hq.sanktuary.studio`, served as static files by the home server (or any static host). The OS stays at `sanktuary.studio`.
- **Link between them:** the HQ links to the OS (desk CRT, `2D OS` button, `2D TERMINAL` on the title). Later the OS can link back from the welcome page.

## Stack (decided for v0.1)

| Layer | Choice | Why |
|---|---|---|
| App shell | Vite + TypeScript, static build | The scene is the product. No server needed, loads fast, deploys anywhere. |
| 3D | Three.js r187, vanilla (no React Three Fiber) | Both research docs agree the hub should own a single game loop. The teardown PDF scores vanilla Three highest (4.6/5) and notes no measured winner ships R3F. Keeps React out of the 60 fps loop. |
| Renderer | WebGLRenderer now, WebGPU/TSL later | WebGL2 runs everywhere today. Move custom shaders to TSL in Phase 4 when we add them. |
| Movement | Own kinematic controller (circle vs boxes) | No physics engine (saves the 1.6 MB Rapier download). Add `three-mesh-bvh` when the Blender collision mesh replaces the boxes. |
| Post | Bloom + grain/vignette/slight chromatic shift | Gives the tubes and CRTs their glow. Bloom is cheaper on phones. |
| Audio | Web Audio API, no library | Room tone, ballast hum, the studio heard through the wall, headphones open it up. |
| UI | Plain DOM over the canvas | Panels, HUD and the OS iframe stay crisp, accessible and selectable. |
| State | localStorage | Look, scores, crates sent. Synced to the account later if wanted. |

**When Next.js comes in:** only if the HQ becomes the front door of `sanktuary.studio` and needs server-rendered pages for search. Until then the OS already handles SEO.

The R3F/Next starters in the brief (satus, react-three-next, ecctrl, triplex) stay as references, not dependencies. `gltfjsx` is not needed with vanilla Three; `glTF-Transform` is (see the pipeline).

## Zones (what's built, what's next)

| Zone | Where | Built in v0.1 | Next |
|---|---|---|---|
| **War room** | North wall | Screen wall: station map with live links to 7 stations, operations board, radar, station clocks, logo screen. Two rows of green-CRT consoles. Desk CRT opens the live 2D OS. Corkboard of active operations with red string. | Pull operations from the OS (Most Wanted, Open verses, Keep Going). Desk CRT shows the OS in-screen before you sit. |
| **Studio** | West, north | Desk, monitor with live waveform, speakers, pads, mic with pop filter, headphones on a stand, foam, ON AIR sign, couch. Music is heard muffled across the floor and gets louder as you walk up. Headphones open it to full and duck the room. Monitor skips tracks. | Renaissance Radio tracks from the Library (needs CORS, see "Live data"). Station picker on the monitor. 10-second take at the mic posted to Open verses. |
| **The wall** | East, north | Six wheat-pasted posters (torn edges, layered over older pastes). Click to read. | Posters from the public events feed so the wall updates itself. |
| **Rec corner** | East, south | Hoop with a timing meter (streak and best on the LED scoreboard). Heavy bag that swings when hit, hit counter. TV on a crate with a console and a handheld; plays SIGNAL RUN, an original 1-bit game. | Channels on the TV: CITIES reels and team vlogs between rounds. AFRO-ASCII from the OS Extras as a second cartridge. Optional shared leaderboard. |
| **Dock** | West, south | Pallets of Sanktuary crates, a wall of shipping boxes, garment rack (Shop), roll-up door half open to the night, yellow DISPATCH bay. Carry a crate to the bay and it goes out to the next station; the manifest counts them. | Rack shows real pieces (Merakaiya included) and links to each product. Street-team sign-up on the manifest. |
| **Walls and columns** | Everywhere | Stand-in tags (SANK, MRND, MHOTC, CITIES, 612, 651, KEEP GOING, WATER NOT FIRE) and a big green pixel S mural. Click a tag to see who did it. | Real scans of Twin Cities tags and pieces (see "Tag scans"). |

## Controls

- **Desktop:** WASD or arrows to walk, Shift to run, drag to look, wheel to zoom, E or Space to use, Esc to step back. Click the floor to walk there; click a thing to walk to it and use it.
- **Phone:** left thumbstick (push to the edge to run), drag anywhere else to look, USE button, tap things. The TV gets an arrow pad.
- **Quick jump bar:** War room, Studio, Wall, Rec, Dock, sound toggle, 2D OS.
- **No WebGL2:** goes straight to the 2D OS.

## Asset pipeline

1. **Model in Blender** (`blender/build_shell.py` builds the current greybox: shell, trusses, columns, screen wall, consoles, pallets, lamps, zone anchors). The .blend lives in the repo and in `Desktop\sanktuary-hq` on Brahima's laptop.
2. **Name things so code can find them:** `col_*` collision proxies, `zone_*` and `spawn` empties, `bulb_<x>_<z>_<on|flicker|dead>` lamps, `screen_*` faces for live screens.
3. **Bake** lighting in Cycles to a second UV set (lightmap), so the web build needs few real-time lights.
4. **Compress:** `npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --texture-compress ktx2` (ETC1S for albedo and lightmaps, UASTC for normals, WebP for UI images).
5. **Load** in `world.ts`, swap the code-built shell for the .glb and keep the same anchors, so interactions don't change.

Budgets: first load under 5 MB on phones and 8 MB on desktop, under 60 draw calls, DPR capped at 1.75 (1.25 on phones), no real-time shadows.

## Tag scans

1. Photograph tags, throw-ups and stickers straight on, in even light, with permission where it applies.
2. Cut out the background (transparent PNG or WebP), level the contrast.
3. Add to `TAGS` in `src/data.ts` with artist, neighbourhood and link, and set `scanned: true`. Later this list moves to the OS so tags can be added without a deploy.
4. Every slot on the walls is already a clickable hotspot that credits the artist.

## Live data (needs one small change in the OS)

The OS already has public endpoints the HQ can use:

- `GET /api/public/library` → Renaissance Radio tracks (`kind: 'Classic'`, `station`, `audio`)
- `GET /api/public/directory` → public events (for the posters)

They don't send CORS headers, so a page on another address can't read them. One small PR in `sanktuary-OS` adding `Access-Control-Allow-Origin: https://hq.sanktuary.studio` to `/api/public/*` unlocks it. Then build the HQ with `VITE_SANKTUARY_API=https://sanktuary.studio`. Until then the studio plays its own house beat and the posters use stand-ins (dates TBA).

## Phases

1. **Greybox, avatar, camera** — done in v0.1. Warehouse, five zones, avatar, controller, follow camera, camera locks, click-to-walk, phone stick.
2. **Boot, title, HUD, look** — done in v0.1. Green rain tied to real loading, title with Enter, Customize and 2D Terminal, quick-jump bar, locker for skin, hoodie, pants and hat.
3. **Blender shell and baked light** — started. Greybox .blend and .glb exported from Brahima's laptop. Next: detail pass (brick openings, windows, pipes, roll-up door ribs), bake, compress, swap into the web build.
4. **Live data and the cultural layer** — CORS change in the OS, Library radio, events on the wall, operations from the OS, first batch of 15 to 25 tag scans, TV channels.
5. **Polish and launch** — sound design pass, more avatar pieces, performance check on a mid-range phone, deploy to `hq.sanktuary.studio`, link from the OS welcome page.

## Open questions for Brahima

- Address: `hq.sanktuary.studio`, or should the HQ become the main front door later?
- Which tags and pieces to scan first, and who to ask?
- Shop at the rack: link out to the existing shop (current plan), or browse pieces in the room?
- Multiplayer (seeing other people walk around) is possible later. Wanted, or keep it a solo walk-through?
- Avatar style: keep the blocky operative, or move to a modelled low-poly character (Phase 3+)?
