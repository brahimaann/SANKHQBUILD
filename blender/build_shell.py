"""Builds blender/hq-shell.blend and exports blender/hq-shell.glb.

Run inside Blender (Scripting tab, or through the Blender MCP server):
    exec(open(r"<repo>/blender/build_shell.py").read())
Set OUT below to where the .blend and exports should go.

Naming rules the web build relies on (see docs/PLAN.md, "Asset pipeline"):
  col_*            invisible collision proxies (the web build turns them into floor-plan boxes)
  zone_*, spawn    empties marking zone anchors and the spawn point
  bulb_<x>_<z>_<on|flicker|dead>   lamp bulbs; the suffix sets the behaviour in code
  screen_*         emissive faces that get a live CanvasTexture in the web build
Coordinates: three.js (x, y up, z south) maps to Blender (x, -z, y).
"""
import bpy, bmesh, math, os
from mathutils import Vector

OUT = r"C:\Users\brahi\Desktop\sanktuary-hq"
bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene
RX, RZ, H = 20.0, 14.0, 11.0


def B(x, y, z):
    return (x, -z, y)


def coll(name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


C_SHELL, C_PROPS, C_LIGHT, C_ZONES, C_COL = [coll(n) for n in ("SHELL", "PROPS", "LIGHTS", "ZONES", "COLLIDERS")]


def mat(name, color, rough=0.9, metal=0.0, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = strength
    return m


M = {
    "concrete": mat("concrete", (0.07, 0.07, 0.065), 0.85),
    "brick": mat("brick", (0.16, 0.06, 0.04), 0.95),
    "steel": mat("steel", (0.04, 0.045, 0.05), 0.55, 0.7),
    "roof": mat("roof", (0.01, 0.01, 0.012), 0.9),
    "screen": mat("screen", (0, 0, 0), 0.3, 0, (0.2, 0.9, 0.35), 3.0),
    "bulb": mat("bulb", (1, 0.8, 0.5), 0.5, 0, (1, 0.75, 0.45), 8.0),
    "wood": mat("wood", (0.15, 0.09, 0.04), 0.9),
    "card": mat("cardboard", (0.32, 0.2, 0.1), 0.9),
}


def box(name, w, h, d, x, y, z, m, c=C_SHELL):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.scale = (w, d, h)
    ob.location = B(x, y, z)
    me.materials.append(m)
    return ob


# shell
box("floor", RX * 2, 0.2, RZ * 2, 0, -0.1, 0, M["concrete"])
box("wall_north", RX * 2, H, 0.6, 0, H / 2, -RZ - 0.3, M["brick"])
box("wall_west", 0.6, H, RZ * 2, -RX - 0.3, H / 2, 0, M["brick"])
box("wall_east", 0.6, H, RZ * 2, RX + 0.3, H / 2, 0, M["brick"])
box("wall_south_w", 13.5, H, 0.6, -13.25, H / 2, RZ + 0.3, M["brick"])
box("wall_south_e", 20.5, H, 0.6, 9.75, H / 2, RZ + 0.3, M["brick"])
box("lintel", 6, H - 4.2, 0.6, -3.5, 4.2 + (H - 4.2) / 2, RZ + 0.3, M["brick"])
box("roof", RX * 2, 0.2, RZ * 2, 0, H + 0.1, 0, M["roof"])
box("rollup_door", 6, 2.6, 0.12, -3.5, 5.5, RZ - 0.05, M["steel"])
for i, z in enumerate((-10, -4, 2, 8)):
    box(f"truss_chord_lo_{i}", RX * 2, 0.35, 0.25, 0, H - 1.4, z, M["steel"])
    box(f"truss_chord_hi_{i}", RX * 2, 0.25, 0.25, 0, H - 0.2, z, M["steel"])
    x, k = -RX + 1, 0
    while x < RX:
        b = box(f"truss_web_{i}_{k}", 0.12, 1.75, 0.12, x, H - 0.8, z, M["steel"])
        b.rotation_euler[1] = 0.6 if k % 2 else -0.6
        x += 2.5
        k += 1
for x in (-7.5, 7.5):
    for z in (-6, 2, 8.5):
        box(f"column_{x}_{z}", 0.55, H, 0.55, x, H / 2, z, M["steel"])
        box(f"footing_{x}_{z}", 0.9, 0.5, 0.9, x, 0.25, z, M["concrete"])
        box(f"col_column_{x}_{z}", 0.9, 2, 0.9, x, 1, z, M["concrete"], C_COL)

# war room
box("screenwall_frame", 17.5, 6.4, 0.3, 0, 5.6, -RZ + 0.3, M["steel"], C_PROPS)
box("screen_map", 8.2, 4.1, 0.05, 0, 6.2, -RZ + 0.47, M["screen"], C_PROPS)
for i, (sx, sy) in enumerate(((-6.4, 7.2), (-6.4, 4.8), (6.4, 7.2), (6.4, 4.8))):
    box(f"screen_side_{i}", 3.6, 2.2, 0.05, sx, sy, -RZ + 0.47, M["screen"], C_PROPS)
for rz in (-10.2, -8.2):
    for x in (-6.2, -3.6, 3.6, 6.2):
        box(f"console_{x}_{rz}", 2.2, 0.9, 1, x, 0.45, rz, M["steel"], C_PROPS)
box("desk_terminal", 2.6, 0.08, 1.2, 0, 0.78, -5.6, M["wood"], C_PROPS)

# dock
for pi, (px, pz) in enumerate(((-17.5, 7), (-17.5, 10.5), (-14, 11.8))):
    box(f"pallet_{pi}", 1.3, 0.14, 1.1, px, 0.07, pz, M["wood"], C_PROPS)
    for i in range(6):
        box(f"crate_{pi}_{i}", 0.6, 0.45, 0.45, px - 0.32 + (i % 2) * 0.64, 0.37 + (i // 4) * 0.46, pz - 0.24 + ((i // 2) % 2) * 0.48, M["card"], C_PROPS)

# lamps: same grid as src/world.ts
lamps = [(-12, -9, "on"), (0, -9, "on"), (12, -9, "flicker"), (-12, 0, "on"), (0, 0, "dead"), (12, 0, "on"), (-12, 9, "on"), (0, 8, "flicker"), (12, 9, "on")]
for x, z, mode in lamps:
    ld = bpy.data.lights.new(f"lamp_{x}_{z}_{mode}", "POINT")
    ld.energy = 0 if mode == "dead" else 1500
    ld.color = (1, 0.78, 0.55)
    lo = bpy.data.objects.new(ld.name, ld)
    C_LIGHT.objects.link(lo)
    lo.location = B(x, H - 3.5, z)
    box(f"bulb_{x}_{z}_{mode}", 0.4, 0.4, 0.4, x, H - 3.15, z, M["bulb"] if mode != "dead" else M["steel"], C_PROPS)
g = bpy.data.lights.new("screen_glow", "AREA")
g.energy, g.color, g.size = 400, (0.4, 1, 0.55), 8
go = bpy.data.objects.new("screen_glow", g)
C_LIGHT.objects.link(go)
go.location = B(0, 6, -RZ + 1.2)
go.rotation_euler = (math.radians(90), 0, 0)

anchors = {"zone_warroom": (0, 0, -6.8), "zone_studio": (-17.6, 0, -2.5), "zone_posters": (19.9, 0, -7.5), "zone_rec": (15, 0, 5), "zone_dock": (-16, 0, 9), "spawn": (0, 0, 10.5), "hoop_rim": (19.05, 3.05, 5), "bag_pivot": (12, 9.5, 10.5), "tv": (16.5, 1.1, 13.3), "dispatch_bay": (-3.5, 0, 12.6)}
for n, p in anchors.items():
    e = bpy.data.objects.new(n, None)
    e.empty_display_type = "ARROWS"
    C_ZONES.objects.link(e)
    e.location = B(*p)

cam = bpy.data.cameras.new("title_cam")
cam.lens = 22
co = bpy.data.objects.new("title_cam", cam)
sc.collection.objects.link(co)
sc.camera = co
co.location = B(0, 5.5, 11)
co.rotation_euler = (Vector(B(0, 3.5, -8)) - co.location).to_track_quat("-Z", "Y").to_euler()
w = bpy.data.worlds.new("night")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.005, 0.006, 0.008, 1)

os.makedirs(OUT + r"\blender", exist_ok=True)
os.makedirs(OUT + r"\exports", exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=OUT + r"\blender\hq-shell.blend")

sc.render.engine = "BLENDER_EEVEE"
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
sc.render.filepath = OUT + r"\exports\hq-shell-preview.png"
bpy.ops.render.render(write_still=True)
for o in bpy.data.objects:
    o.select_set(o.users_collection[0].name in ("SHELL", "PROPS", "ZONES"))
bpy.ops.export_scene.gltf(filepath=OUT + r"\exports\hq-shell.glb", export_format="GLB", use_selection=True, export_apply=True, export_lights=False, export_cameras=False, export_extras=True)
