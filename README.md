# SANKTUARY HQ

A walkable 3D warehouse: the agency's hideout. War room, studio, the wall, rec corner, the dock, graffiti everywhere. Separate from the 2D Sanktuary OS, which it links into.

![Title](docs/shot-0-title.png)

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

- `src/world.ts` the warehouse, zones, hotspots and props
- `src/player.ts` the operative, controller and follow camera
- `src/main.ts` boot, title, HUD, input, interactions, the loop
- `src/screens.ts` live screens (map, ops, radar, clocks, studio, scoreboard, manifest)
- `src/tvgame.ts` SIGNAL RUN, the TV cartridge
- `src/audio.ts` room tone, studio music, headphones, sound effects
- `src/textures.ts` everything drawn in code (concrete, brick, posters, tags, the pixel S)
- `src/data.ts` stations, operations, posters, tags, tracks
- `blender/` greybox .blend, its build script and the exported .glb
- `docs/PLAN.md` the plan: zones, interactions, stack, asset pipeline, phases
