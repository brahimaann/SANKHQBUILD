# Sanktuary HQ: notes for coding agents (Codex, Claude, others)

A real-time 3D HQ for Sanktuary: a Northeast Minneapolis arts warehouse the crew "just moved into",
which fills up with their own posters, books and props over time. It is a portal into the
Sanktuary world and a living archive. It is built separately from the Sanktuary OS site.

## Where things are

- `prototypes/` is the live build. Everything current happens here. `src/` is the older v0.2 cube viewer and is not in use.
  - `proto.ts`: the room. It covers the shell, lights, props, interactions, the walking camera and the post chain.
  - `building.ts`: the loft deck, the stair, the south wall, ceiling services and the cutaway caps.
  - `archive.ts` and `public/a/data/archive.json`: the crew's own posters, books and props. Each entry takes the next free spot.
  - `station.ts`: the big map screen. `dossier.ts`: station files. `library.ts`, `merch.ts`, `spray.ts`, `hoop.ts` and `distress.ts` each cover one zone.
  - `public/a/`: the assets.
    - `props/{made,polyhaven}/*.glb`: meshopt + WebP.
    - `models/`: Poly Haven models stored as .json.
    - `tex/<id>/{Diffuse,nor_gl,arm}.jpg`.
    - `data/hq.json`: stations, artists, events, reads and merch. These are SAMPLES until the OS feed exists.
- `blender/`: Blender scripts. The .blend files and raw downloads stay on the owner's PC and are never committed.

## Run

- Dev: `npx vite prototypes --config prototypes/vite.config.ts`
- Type check:

  ```
  npx tsc --noEmit --strict --target es2022 --module esnext --moduleResolution bundler --skipLibCheck --lib es2022,dom --types vite/client prototypes/proto.ts
  ```

- The default is walking mode: WASD or arrows, drag to look, click to use, click the floor to walk, and M for the cutaway map. Add `?full` to the URL for the old fully dressed room with fixed viewpoints. `?ui=a|b|c` picks the UI style, and B (in-world) is the chosen one.

## Rules from the owner

- Push only to branch `claude/project-thread-iongl2`. It is the default branch. Never push to `main`.
- Keep the total committed .glb payload under 10 MB. Download Poly Haven assets at 1K at most, and 512 px for small clutter. Run every model through `gltf-transform optimize --compress meshopt --texture-compress webp`.
- There is no money, ledger or prices anywhere in the room. Checkout stays external, in the Shop.
- The signal green is `#4B9560`. The 7 stations are Twin Cities, Seattle, Philadelphia, London, Riyadh, Houston and Atlanta.
- The look is photo-textured lo-fi realism (Fears to Fathom, PS2 survival horror), not clean PBR:
  - Every surface is photo-textured.
  - Bloom only on bulbs, CRTs and neon.
  - Crushed blacks.
  - A 540-600p buffer with a 4x4 Bayer dither.
- Layout rules:
  - No artificial partitions, cages or railings dividing zones.
  - The loft is only overhead on the south wall.
  - There is a clear 3.5 x 3.5 m shooting lane at the hoop.
- Show the owner a prototype before any major build.
- The full vision, influences and the owner's own prompts: docs/VISION.md.
- Lights: change `intensity`, never `.visible`. Toggling visibility recompiles every shader.

## Testing

Headless Chromium with SwiftShader works at 960x540. 1080p times out. Rendering is slow there, so the walking moves slowly in tests.
