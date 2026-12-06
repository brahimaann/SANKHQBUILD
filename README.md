# SANKTUARY HQ

A photoreal 3D warehouse you look around from six focus points: the agency's hideout. War room, studio, the wall, rec corner, the dock, graffiti everywhere. Separate from the 2D Sanktuary OS, which it links into.

![Entrance](docs/v02-entrance.png)

## Run it

```
npm install
npm run dev        # http://localhost:5173
npm run build      # static files in dist/
```

Optional env (in `.env.local`):

- `VITE_SANKTUARY_API=https://sanktuary.studio` pulls Renaissance Radio and events (needs CORS on the OS, see docs/PLAN.md)
- `VITE_OS_URL=https://sanktuary.studio` where the desk CRT and the 2D buttons go

## Layout

- `src/focus.ts` the six focus points, cube face layout and every marker
- `src/main.ts` boot, title, 360° viewer, markers, interactions, the loop
- `public/cubes/<focus>/` pre-rendered 360° faces from Blender
- `src/screens.ts` live screens (map, ops, radar, clocks, studio, scoreboard, manifest)
- `src/tvgame.ts` SIGNAL RUN, the TV cartridge
- `src/audio.ts` room tone, studio music, headphones, sound effects
- `src/textures.ts` everything drawn in code (concrete, brick, posters, tags, the pixel S)
- `src/data.ts` stations, operations, posters, tags, tracks
- `blender/build_real.py` builds the photoreal scene; `blender/render_cubes.py` renders the faces; `build_shell.py` is the old greybox
- `docs/PLAN.md` the plan: zones, interactions, stack, asset pipeline, phases
