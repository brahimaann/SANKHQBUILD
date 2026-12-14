# Blender props for the war room

Game-ready .glb props for the three.js room. Every file has been through
`gltf-transform optimize --compress meshopt --texture-compress webp --simplify false`,
so the loader needs `MeshoptDecoder` (`three/examples/jsm/libs/meshopt_decoder.module.js`)
set on the `GLTFLoader`. No KTX2 is used, so no transcoder is needed.

Units are metres, glTF Y up. Every pivot sits at the bottom centre at (0, 0, 0), except
`heavy_bag`, whose pivot is at the top of the beam clamp so the file can be hung from a beam.

## made/ (modelled in Blender for this room)

| file | tris | KB | notes |
|---|---:|---:|---|
| easel.glb | 1512 | 758 | A-frame studio easel, 1.9 m, 0.9 x 1.1 m canvas on stretcher bars |
| mic_stand.glb | 1940 | 255 | round base, boom arm, condenser mic, pop filter on a gooseneck |
| backboard_rig.glb | 1668 | 289 | 1.8 x 1.05 m board on a wall bracket 0.5 m off the wall, orange rim, low-poly chain net. The wall plate's back face is at local z = -0.56, with the rim pointing toward +z. Put the pivot about 2.52 m above the floor for a 3.05 m rim |
| heavy_bag.glb | 1938 | 433 | 1.1 m leather bag, four chains to a swivel, chain to a beam clamp. The pivot is the top of the clamp, and the bag hangs 2.22 m below it |
| drop_cloth.glb | 2208 | 638 | 3.2 x 2.6 m canvas sheet from a cloth simulation, 2.5 mm solidify, folds and a bunched corner |
| rug_persian.glb | 2232 | 925 | 3.2 x 2.3 m rug from a cloth simulation, 3 mm solidify, one lifted corner, fringe on the short ends. The weave pattern is in the normal map |

All hard edges have applied 3-5 mm bevels. UVs are box-projected at world scale, while the cloth keeps its grid UVs.
Materials are Principled BSDF built from Poly Haven CC0 texture sets (fine_grained_wood,
rough_linen, metal_plate, metal_plate_02, brown_leather, rusty_painted_metal,
painted_plaster_wall, quatrefoil_jacquard_fabric), with some diffuse maps recoloured.

## polyhaven/ (CC0 models from polyhaven.com, decimated and recompressed)

| file | tris | KB | tex |
|---|---:|---:|---:|
| wooden_bookshelf_worn.glb | 5820 | 559 | 1024 |
| steel_frame_shelves_01.glb | 4348 | 185 | 1024 |
| WoodenTable_01.glb | 952 | 227 | 1024 |
| metal_office_desk.glb | 5815 | 181 | 1024 |
| WoodenChair_01.glb | 5820 | 335 | 1024 |
| wooden_ladder.glb | 5817 | 431 | 1024 |
| book_encyclopedia_set_01.glb | 1919 | 100 | 512 |
| desk_lamp_arm_01.glb | 1939 | 149 | 512 |
| industrial_pipe_lamp.glb | 1937 | 136 | 512 |
| painted_wooden_stool.glb | 676 | 82 | 512 |
| spray_paint_bottles.glb | 1940 | 106 | 512 |
| wooden_bucket_01.glb | 1939 | 119 | 512 |
| boombox.glb | 1939 | 195 | 512 |
| wooden_crate_01.glb | 1937 | 115 | 512 |

Budgets: furniture is under 6k tris, secondary props under 2k, and the cloth pieces under 2.5k.
The total is 54,296 tris and 6.07 MB.

Caveats:
- `steel_frame_shelves_01`: the source file is modelled 10x too large (21 m tall). It is scaled to 2.14 m here.
- `WoodenChair_01`: the source file is 2.27 m tall, and it is left as it came.
- Poly Haven has no easel, mic, hoop, punching bag, rug, curtains, headphones or pallet.
  The boombox stands in for speakers and the crate for a pallet.
- These files live in `prototypes/public/a/props/`, so Vite copies them into `dist` as they are. `proto.ts` loads them
  through `glb()` / `gprop()`. That code shares one GLTFLoader with MeshoptDecoder, normalizes the materials
  and shadows, uses box proxies for picking, and loads in two batches.

The .blend file, the raw Poly Haven downloads and the build scripts stay on the build PC and are not committed here.

## clutter-grime.glb (made/)

14 small props in one file. They share a single 1024 px photo atlas, a 4x4 grid of 256 px tiles.
The atlas is built from crops of the Poly Haven photos already downloaded (crate wood, book paper, metal plate,
rusty paint, plaster, linen, leather), with original print art drawn on top: pizza lid, cans, cigarette pack,
lighter, magazine, CD, game case, VHS label, cleaner label, phone screen, flyers and masking tape.
No brand names or third-party artwork are used. The sampler is NEAREST, and three.js uses LinearMipmapNearest
when the texture is shrunk.

| node | tris |
|---|---:|
| pizza_box | 12 |
| can_crushed_red | 44 |
| can_crushed_green | 44 |
| lighter | 12 |
| cig_pack | 12 |
| magazine | 12 |
| magazine_open | 4 |
| cd_stack | 48 |
| game_stack | 36 |
| vhs_stack | 36 |
| spray_bottle | 72 |
| burner_phone | 12 |
| flyer_a | 12 |
| flyer_b | 12 |

368 tris in total, 67 KB (WebP atlas plus meshopt). Every node has its origin at its own bottom-centre.
`gpiece()` in `proto.ts` takes a node by name and keeps the node's own transform, because that transform holds
meshopt's dequantisation. The file was compressed with `--join false`, so the nodes stay separate.
All 21 .glb files come to 6.14 MB.
