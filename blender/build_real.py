"""Realistic Sanktuary HQ warehouse, built from CC0 Poly Haven textures and props.

Run inside Blender 5.x (Scripting tab or the Blender MCP server):
    exec(open(r"<repo>/blender/build_real.py").read())

Needs the downloads in ROOT/assets/polyhaven (fetch_polyhaven.py) and the decals
(tags, posters, screens, signs) in ROOT/assets/decals (rendered from src/textures.ts).
Layout matches the web build: three.js (x, y up, z south) -> Blender (x, -z, y).
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Euler

ROOT = r"C:\Users\brahi\Desktop\sanktuary-hq"
PH = os.path.join(ROOT, "assets", "polyhaven")
DEC = os.path.join(ROOT, "assets", "decals")
RX, RZ, H = 20.0, 14.0, 11.0
random.seed(7)

bpy.ops.wm.read_homefile(use_empty=True)
sc = bpy.context.scene


def B(x, y, z):
    return Vector((x, -z, y))


def coll(name, parent=None, hide=False):
    c = bpy.data.collections.new(name)
    (parent or sc.collection).children.link(c)
    if hide:
        c.hide_render = True
        c.hide_viewport = True
    return c


C = {n: coll(n) for n in ("SHELL", "WARROOM", "STUDIO", "WALL", "REC", "DOCK", "DRESSING", "LIGHTS", "CAMERAS")}
LIB = coll("_LIB", hide=True)

# ---------------------------------------------------------------- materials


def _img(path, non_color=False):
    im = bpy.data.images.load(path, check_existing=True)
    if non_color:
        im.colorspace_settings.name = "Non-Color"
    return im


def pbr(name, tex, scale=1.0, tint=None, rough_mul=1.0, metal=None):
    """World-space box-projected PBR material, so big walls and small parts share one scale."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    p = N["Principled BSDF"]
    geo = N.new("ShaderNodeNewGeometry")
    mp = N.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = (1 / scale,) * 3
    L.new(geo.outputs["Position"], mp.inputs["Vector"])
    d = os.path.join(PH, "tex", tex)

    def tnode(file, nc):
        t = N.new("ShaderNodeTexImage")
        t.image = _img(os.path.join(d, file), nc)
        t.projection = "BOX"
        t.projection_blend = 0.25
        L.new(mp.outputs["Vector"], t.inputs["Vector"])
        return t

    files = os.listdir(d)
    f = lambda k: next((x for x in files if x.startswith(k)), None)
    if f("Diffuse"):
        col = tnode(f("Diffuse"), False)
        if tint:
            mix = N.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1
            mix.inputs[7].default_value = (*tint, 1)
            L.new(col.outputs["Color"], mix.inputs[6])
            L.new(mix.outputs[2], p.inputs["Base Color"])
        else:
            L.new(col.outputs["Color"], p.inputs["Base Color"])
    elif tint:
        p.inputs["Base Color"].default_value = (*tint, 1)
    if f("Rough"):
        r = tnode(f("Rough"), True)
        mm = N.new("ShaderNodeMath")
        mm.operation = "MULTIPLY"
        mm.inputs[1].default_value = rough_mul
        L.new(r.outputs["Color"], mm.inputs[0])
        L.new(mm.outputs[0], p.inputs["Roughness"])
    if f("nor_gl"):
        n = tnode(f("nor_gl"), True)
        nm = N.new("ShaderNodeNormalMap")
        L.new(n.outputs["Color"], nm.inputs["Color"])
        L.new(nm.outputs["Normal"], p.inputs["Normal"])
    if metal is not None:
        p.inputs["Metallic"].default_value = metal
    elif f("Metal"):
        L.new(tnode(f("Metal"), True).outputs["Color"], p.inputs["Metallic"])
    return m


def flat(name, color, rough=0.6, metal=0.0, emit=None, strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    if emit:
        p.inputs["Emission Color"].default_value = (*emit, 1)
        p.inputs["Emission Strength"].default_value = strength
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha
    return m


def picture(name, file, emit=0.0, rough=0.85, alpha=True, dim=1.0):
    """An image on a plane: posters, tags (alpha), screens (emissive)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    p = N["Principled BSDF"]
    t = N.new("ShaderNodeTexImage")
    t.image = _img(os.path.join(DEC, file))
    t.interpolation = "Cubic"
    if dim != 1.0:
        mix = N.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        mix.blend_type = "MULTIPLY"
        mix.inputs["Factor"].default_value = 1
        mix.inputs[7].default_value = (dim, dim, dim, 1)
        L.new(t.outputs["Color"], mix.inputs[6])
        col = mix.outputs[2]
    else:
        col = t.outputs["Color"]
    L.new(col, p.inputs["Base Color"])
    p.inputs["Roughness"].default_value = rough
    if emit:
        L.new(col, p.inputs["Emission Color"])
        p.inputs["Emission Strength"].default_value = emit
    if alpha:
        L.new(t.outputs["Alpha"], p.inputs["Alpha"])
    return m


M = {
    "floor": pbr("concrete_floor", "concrete_floor_worn_001", 3.0, tint=(0.62, 0.6, 0.57)),
    "brick": pbr("brick", "red_brick_03", 2.2, tint=(0.85, 0.8, 0.78)),
    "plinth": pbr("concrete_wall", "concrete_wall_008", 2.5, tint=(0.55, 0.55, 0.53)),
    "roof": pbr("corrugated", "corrugated_iron_02", 2.0, tint=(0.25, 0.25, 0.25)),
    "steel": pbr("steel", "rusty_metal_02", 1.5, tint=(0.35, 0.36, 0.38), metal=0.6),
    "steel_dark": pbr("steel_dark", "metal_plate", 1.0, tint=(0.08, 0.085, 0.09)),
    "rust": pbr("rust", "rust_coarse_01", 1.2),
    "shutter": pbr("shutter", "painted_metal_shutter", 2.0, tint=(0.55, 0.57, 0.58)),
    "leather": pbr("bag_leather", "fabric_leather_02", 0.5, tint=(0.35, 0.06, 0.04), rough_mul=0.8),
    "plywood": pbr("plywood", "plywood", 1.2),
    "wood": pbr("wood", "wood_table_001", 1.0, tint=(0.7, 0.55, 0.42)),
    "planks": pbr("planks", "dark_wooden_planks", 1.5),
    "cork": pbr("cork", "plywood", 0.6, tint=(0.75, 0.52, 0.3), rough_mul=1.2),
    "foam": flat("foam", (0.02, 0.022, 0.02), 1.0),
    "black": flat("black_plastic", (0.015, 0.015, 0.015), 0.45),
    "beige": flat("beige_plastic", (0.55, 0.52, 0.45), 0.5),
    "chrome": flat("chrome", (0.8, 0.8, 0.8), 0.15, 1.0),
    "rim": flat("rim", (0.8, 0.18, 0.04), 0.35, 0.8),
    "net": flat("net", (0.9, 0.9, 0.9), 0.8),
    "board": flat("backboard", (0.85, 0.85, 0.85), 0.25),
    "rug": pbr("rug", "fabric_leather_02", 0.8, tint=(0.25, 0.06, 0.04), rough_mul=1.5),
    "line": flat("court_line", (0.6, 0.58, 0.52), 0.9),
    "string": flat("red_string", (0.5, 0.02, 0.02), 0.8),
    "bulb_on": flat("bulb_on", (1, 0.8, 0.55), 0.4, 0, (1, 0.72, 0.42), 30),
    "bulb_off": flat("bulb_off", (0.15, 0.15, 0.15), 0.3),
    "tube": flat("tube", (1, 1, 1), 0.3, 0, (0.85, 0.95, 1.0), 25),
    "led_green": flat("led_green", (0, 0, 0), 0.3, 0, (0.3, 1.0, 0.45), 15),
    "night": flat("night", (0, 0, 0), 1, 0, (0.02, 0.03, 0.06), 0.12),
    "far_window": flat("far_window", (0, 0, 0), 1, 0, (1.0, 0.78, 0.5), 2.5),
}


# ---------------------------------------------------------------- geometry helpers


def box(name, w, h, d, x, y, z, mat, c, rot=(0, 0, 0)):
    """Box sized in three.js terms (w along x, h up, d along z), positioned by its centre."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.location = B(x, y, z)
    ob.rotation_euler = rot
    me.materials.append(mat)
    return ob


def plane(name, w, h, x, y, z, facing, mat, c, tilt=0.0):
    """Upright plane w x h whose front faces `facing` ('n','s','e','w','up')."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5)
    bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
    bm.to_mesh(me)
    bm.free()
    uv = me.uv_layers.new()
    for li, loop in enumerate(me.loops):
        v = me.vertices[loop.vertex_index].co
        uv.data[li].uv = (v.x / w + 0.5, v.y / h + 0.5)
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.location = B(x, y, z)
    rz = {"s": 0, "n": math.pi, "e": math.pi / 2, "w": -math.pi / 2}
    if facing == "up":
        ob.rotation_euler = (0, 0, tilt)
    else:
        # grid lies in XY facing +Z; stand it up to face -Y (three +z, south), then turn
        ob.rotation_euler = Euler((math.pi / 2, tilt, rz[facing]), "XYZ")
    me.materials.append(mat)
    return ob


def cyl(name, r, h, x, y, z, mat, c, verts=24, rot=(0, 0, 0), r2=None):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=verts, radius1=r, radius2=r if r2 is None else r2, depth=h)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.location = B(x, y, z)
    ob.rotation_euler = rot
    me.materials.append(mat)
    return ob



def torus(name, R, r, x, y, z, mat, c, rot=(0, 0, 0), seg=32, rseg=10):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = 2 * math.pi * i / seg
        ring = []
        for j in range(rseg):
            b = 2 * math.pi * j / rseg
            ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rings.append(ring)
    for i in range(seg):
        for j in range(rseg):
            a, b2 = rings[i], rings[(i + 1) % seg]
            bm.faces.new((a[j], b2[j], b2[(j + 1) % rseg], a[(j + 1) % rseg]))
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.location = B(x, y, z)
    ob.rotation_euler = rot
    me.materials.append(mat)
    return ob


def sphere(name, r, x, y, z, mat, c):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=r)
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    c.objects.link(ob)
    ob.location = B(x, y, z)
    me.materials.append(mat)
    return ob


def ibeam(name, length, x, y, z, axis, c, size=0.45):
    """I-section steel: flanges plus web. axis: 'x', 'y' (vertical) or 'z'."""
    t = 0.035
    parts = []
    if axis == "y":
        parts += [box(f"{name}_f1", size, length, t, x, y, z - size / 2, M["steel"], c), box(f"{name}_f2", size, length, t, x, y, z + size / 2, M["steel"], c), box(f"{name}_w", t, length, size, x, y, z, M["steel"], c)]
    elif axis == "x":
        parts += [box(f"{name}_f1", length, t, size * 0.6, x, y + size / 2, z, M["steel"], c), box(f"{name}_f2", length, t, size * 0.6, x, y - size / 2, z, M["steel"], c), box(f"{name}_w", length, size, t, x, y, z, M["steel"], c)]
    else:
        parts += [box(f"{name}_f1", size * 0.6, t, length, x, y + size / 2, z, M["steel"], c), box(f"{name}_f2", size * 0.6, t, length, x, y - size / 2, z, M["steel"], c), box(f"{name}_w", t, size, length, x, y, z, M["steel"], c)]
    return parts


# ---------------------------------------------------------------- props from Poly Haven

_loaded = {}


def lib(mid):
    """Import a Poly Haven glTF once into a hidden collection; returns that collection."""
    if mid in _loaded:
        return _loaded[mid]
    d = os.path.join(PH, "models", mid)
    g = next(f for f in os.listdir(d) if f.endswith(".gltf"))
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(d, g))
    new = [o for o in bpy.data.objects if o not in before]
    c = bpy.data.collections.new("lib_" + mid)
    LIB.children.link(c)
    for o in new:
        for uc in list(o.users_collection):
            uc.objects.unlink(o)
        c.objects.link(o)
    # put the model's footprint centre at the origin, base on the floor
    mins = Vector((1e9,) * 3)
    maxs = Vector((-1e9,) * 3)
    for o in new:
        if o.type == "MESH":
            for v in o.bound_box:
                w = o.matrix_world @ Vector(v)
                mins = Vector(map(min, mins, w))
                maxs = Vector(map(max, maxs, w))
    c.instance_offset = Vector(((mins.x + maxs.x) / 2, (mins.y + maxs.y) / 2, mins.z))
    c["size"] = list(maxs - mins)
    _loaded[mid] = c
    return c


def prop(mid, x, y, z, c, yaw=0.0, scale=1.0):
    """Place a Poly Haven model. yaw in degrees around the vertical."""
    src = lib(mid)
    e = bpy.data.objects.new(f"{mid}", None)
    e.instance_type = "COLLECTION"
    e.instance_collection = src
    e.location = B(x, y, z)
    e.rotation_euler = (0, 0, math.radians(yaw))
    e.scale = (scale,) * 3
    c.objects.link(e)
    return e


def size(mid):
    return Vector(lib(mid)["size"])


# ================================================================ SHELL
S = C["SHELL"]
fl = plane("floor", RX * 2, RZ * 2, 0, 0, 0, "up", M["floor"], S)
plane("roof", RX * 2, RZ * 2, 0, H, 0, "up", M["roof"], S).rotation_euler = (math.pi, 0, 0)
for nm, w, x, z, face in (("wall_n", RX * 2, 0, -RZ, "s"), ("wall_w", RZ * 2, -RX, 0, "e"), ("wall_e", RZ * 2, RX, 0, "w")):
    plane(nm, w, H, x, H / 2, z, face, M["brick"], S)
plane("wall_s_w", 13.5, H, -13.25, H / 2, RZ, "n", M["brick"], S)
plane("wall_s_e", 20.5, H, 9.75, H / 2, RZ, "n", M["brick"], S)
plane("lintel", 6, H - 4.2, -3.5, 4.2 + (H - 4.2) / 2, RZ, "n", M["brick"], S)
# concrete plinth along the walls
for nm, w, x, z, rot in (("plinth_n", RX * 2, 0, -RZ + 0.1, 0), ("plinth_w", RZ * 2, -RX + 0.1, 0, 1), ("plinth_e", RZ * 2, RX - 0.1, 0, 1)):
    if rot:
        box(nm, 0.2, 0.9, w, x, 0.45, z, M["plinth"], S)
    else:
        box(nm, w, 0.9, 0.2, x, 0.45, z, M["plinth"], S)
# night outside the bay door
plane("night", 8, 6, -3.5, 3, RZ + 2.5, "n", M["night"], S)
plane("street", 8, 6, -3.5, -0.01, RZ + 3, "up", M["floor"], S)
# lit windows across the street, just in front of the night backdrop
rng = random.Random(4)
for i in range(14):
    plane(f"far_window_{i}", 0.35, 0.5, -7 + rng.random() * 7 + 0.17, 1.75 + rng.random() * 4.5, RZ + 2.4, "n", M["far_window"], S)
# columns (I-beams on footings) and roof trusses
for x in (-7.5, 7.5):
    for z in (-6, 2, 8.5):
        ibeam(f"col_{x}_{z}", H, x, H / 2, z, "y", S, 0.42)
        box(f"footing_{x}_{z}", 0.95, 0.4, 0.95, x, 0.2, z, M["plinth"], S)
for i, z in enumerate((-10, -4, 2, 8)):
    ibeam(f"truss_lo_{i}", RX * 2, 0, H - 1.6, z, "x", S, 0.3)
    ibeam(f"truss_hi_{i}", RX * 2, 0, H - 0.25, z, "x", S, 0.25)
    for k, x in enumerate(range(-19, 20, 2)):
        b = box(f"web_{i}_{k}", 0.08, 1.75, 0.08, x, H - 0.92, z, M["steel"], S)
        b.rotation_euler = (0, 0.62 if k % 2 else -0.62, 0)
for x in (-14, -7, 0, 7, 14):
    ibeam(f"purlin_{x}", RZ * 2, x, H - 0.1, 0, "z", S, 0.18)
# skylights (moonlit)
for x, z in ((-4, -1), (6, 5)):
    plane(f"skylight_{x}", 3, 3, x, H - 0.02, z, "up", flat(f"sky_{x}", (0, 0, 0), 1, 0, (0.08, 0.12, 0.2), 3), S).rotation_euler = (math.pi, 0, 0)

# ================================================================ LIGHTS
LG = C["LIGHTS"]


def point(name, x, y, z, watts, color, radius=0.1):
    ld = bpy.data.lights.new(name, "POINT")
    ld.energy = watts
    ld.color = color
    ld.shadow_soft_size = radius
    o = bpy.data.objects.new(name, ld)
    LG.objects.link(o)
    o.location = B(x, y, z)
    return o


def spot(name, x, y, z, watts, color, angle=70, blend=0.6, aim=(0, -1, 0)):
    ld = bpy.data.lights.new(name, "SPOT")
    ld.energy = watts
    ld.color = color
    ld.spot_size = math.radians(angle)
    ld.spot_blend = blend
    ld.shadow_soft_size = 0.15
    o = bpy.data.objects.new(name, ld)
    LG.objects.link(o)
    o.location = B(x, y, z)
    d = Vector((aim[0], -aim[2], aim[1]))
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o


WARM = (1.0, 0.72, 0.45)
lamps = [(-12, -9, "on"), (0, -9, "on"), (12, -9, "on"), (-12, 0, "on"), (0, 0, "off"), (12, 0, "on"), (-12, 9, "on"), (0, 8, "on"), (12, 9, "on")]
for x, z, mode in lamps:
    prop("hanging_industrial_lamp", x, H - 3.6, z, S, scale=1.6)
    cyl(f"lampcord_{x}_{z}", 0.012, 3.0, x, H - 1.6, z, M["black"], S, 8)
    if mode == "on":
        spot(f"lamp_{x}_{z}", x, H - 3.7, z, 2600, WARM, 95, 0.8)
        point(f"lampglow_{x}_{z}", x, H - 3.5, z, 60, WARM, 0.05)
# fluorescent tubes over the war room
for x in (-6, -2, 2, 6):
    prop("mounted_fluorescent_lights", x, 9.2, -8.5, S, yaw=90)
    ld = bpy.data.lights.new(f"tube_{x}", "AREA")
    ld.shape = "RECTANGLE"
    ld.size, ld.size_y = 1.6, 0.15
    ld.energy = 220 if x != 2 else 40
    ld.color = (0.86, 0.95, 1.0)
    o = bpy.data.objects.new(ld.name, ld)
    LG.objects.link(o)
    o.location = B(x, 9.0, -8.5)
# glow off the screen wall, warm studio lamp, cold street light through the door, red rec neon
g = bpy.data.lights.new("screen_glow", "AREA")
g.shape, g.size, g.size_y, g.energy, g.color = "RECTANGLE", 16, 6, 900, (0.35, 1.0, 0.5)
go = bpy.data.objects.new("screen_glow", g)
LG.objects.link(go)
go.location = B(0, 5.6, -RZ + 0.7)
go.rotation_euler = (math.radians(90), 0, 0)
spot("street", -3.5, 4.0, RZ + 3.5, 1200, (1.0, 0.72, 0.45), 60, 0.7, aim=(0, -0.5, -1))  # sodium streetlight
point("studio_lamp", -18.6, 1.6, -4.2, 70, (1.0, 0.65, 0.35), 0.15)
point("rec_neon", 19.2, 4.5, 9.0, 150, (1.0, 0.2, 0.15), 0.4)
sun = bpy.data.lights.new("moon", "SUN")
sun.energy, sun.color, sun.angle = 0.25, (0.55, 0.65, 1.0), 0.05
so = bpy.data.objects.new("moon", sun)
LG.objects.link(so)
so.rotation_euler = (math.radians(15), math.radians(10), 0)

# world: near black with a thin haze for the light cones
w = bpy.data.worlds.new("hq")
sc.world = w
w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (0.004, 0.005, 0.007, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
vol = w.node_tree.nodes.new("ShaderNodeVolumePrincipled")
vol.inputs["Density"].default_value = 0.006
vol.inputs["Anisotropy"].default_value = 0.35
w.node_tree.links.new(vol.outputs[0], w.node_tree.nodes["World Output"].inputs["Volume"])

# ================================================================ WAR ROOM
W = C["WARROOM"]
box("screenwall", 17.6, 6.4, 0.35, 0, 5.6, -RZ + 0.35, M["steel_dark"], W)
plane("screen_map", 8.2, 4.1, 0, 6.2, -RZ + 0.54, "s", picture("scr_map", "screen_map.png", 3.0, 0.3, False), W)
for i, (sx, sy, f) in enumerate(((-6.4, 7.2, "screen_ops.png"), (-6.4, 4.8, "screen_radar.png"), (6.4, 7.2, "screen_clocks.png"), (6.4, 4.8, "screen_logo.png"))):
    plane(f"screen_{i}", 3.6, 2.2, sx, sy, -RZ + 0.54, "s", picture(f"scr_{i}", f, 3.0, 0.3, False), W)
plane("sign_hq", 6, 0.6, 0, 8.95, -RZ + 0.54, "s", picture("sign_hq", "sign_hq.png", 4.0, 0.3, False), W)
# console rows: steel desks with CRT monitors
for row, z in enumerate((-10.2, -8.2)):
    for x in (-6.2, -3.6, 3.6, 6.2):
        prop("metal_office_desk", x, 0, z, W, yaw=180)
        prop("Television_01", x - 0.25, 0.76, z - 0.05, W, yaw=180, scale=0.8)
        prop("metal_stool_01", x, 0, z + 0.85, W, yaw=random.uniform(0, 360))
# the terminal desk
prop("metal_office_desk", 0, 0, -5.6, W, yaw=180)
prop("Television_01", 0, 0.76, -5.65, W, yaw=180, scale=0.9)
prop("desk_lamp_arm_01", 0.7, 0.76, -5.8, W, yaw=200)
prop("vintage_radio_transceiver", -0.75, 0.76, -5.75, W, yaw=170, scale=0.8)
prop("metal_stool_01", 0, 0, -4.7, W)
# ops corkboard with pinned cards and red string
ex, ez = -14.5, -RZ + 0.12
box("corkboard", 8.4, 3.6, 0.06, ex, 2.9, ez, M["cork"], W)
box("cork_frame", 8.6, 3.8, 0.04, ex, 2.9, ez - 0.03, M["wood"], W)
pins = []
for i in range(8):
    cx, cy = ex - 3.1 + (i % 4) * 2.05, 3.8 - (i // 4) * 1.6
    plane(f"effort_{i}", 1.6, 1.07, cx, cy, ez + 0.05, "s", picture(f"eff_{i}", f"effort_{i}.png", 0, 0.9, False), W, tilt=random.uniform(-0.04, 0.04))
    cyl(f"pin_{i}", 0.025, 0.03, cx, cy + 0.44, ez + 0.07, M["rim"], W, 8, rot=(math.pi / 2, 0, 0))
    pins.append(B(cx, cy + 0.44, ez + 0.075))
cu = bpy.data.curves.new("string", "CURVE")
cu.dimensions = "3D"
cu.bevel_depth = 0.004
sp = cu.splines.new("POLY")
order = [0, 5, 2, 7, 3, 4, 1, 6]
sp.points.add(len(order) - 1)
for k, i in enumerate(order):
    sp.points[k].co = (*pins[i], 1)
so_ = bpy.data.objects.new("red_string", cu)
W.objects.link(so_)
so_.data.materials.append(M["string"])
plane("sign_ops", 8.4, 0.5, ex, 5.05, ez + 0.05, "s", picture("sign_ops", "sign_ops.png", 1.5, 0.5, False), W)
prop("standing_chalkboard_01", -9.6, 0, -11.6, W, yaw=150)
prop("security_camera_01", -RX + 0.3, 7.5, -RZ + 0.3, W, yaw=-135)

# ================================================================ STUDIO
T = C["STUDIO"]
sx, sz = -17.6, -2.5
plane("rug", 6, 5, sx + 0.8, 0.005, sz, "up", M["rug"], T)
for i in range(5):
    for j in range(3):
        box(f"foam_{i}_{j}", 0.1, 0.9, 0.9, -RX + 0.06, 1.6 + j * 1.0, sz - 2 + i * 1.0, M["foam"], T)
box("studio_desk_top", 1.2, 0.05, 2.9, sx, 0.78, sz, M["wood"], T)
for dz in (-1.35, 1.35):
    box(f"studio_desk_leg_{dz}", 1.1, 0.76, 0.05, sx, 0.38, sz + dz, M["steel_dark"], T)
box("monitor", 0.05, 0.72, 1.3, sx - 0.35, 1.35, sz, M["black"], T)
plane("monitor_screen", 1.22, 0.66, sx - 0.32, 1.35, sz, "e", picture("scr_studio", "screen_crt.png", 2.5, 0.3, False), T)
box("monitor_stand", 0.25, 0.3, 0.25, sx - 0.38, 0.95, sz, M["black"], T)
for dz in (-1.1, 1.1):
    box(f"speaker_{dz}", 0.3, 0.48, 0.34, sx - 0.25, 1.05, sz + dz, M["black"], T)
    cyl(f"woofer_{dz}", 0.11, 0.02, sx - 0.09, 1.0, sz + dz, M["chrome"], T, 24, rot=(0, math.pi / 2, 0))
prop("classic_laptop", sx + 0.2, 0.8, sz - 0.6, T, yaw=90, scale=0.9)
prop("cassette_player", sx + 0.15, 0.8, sz + 0.75, T, yaw=80)
# headphones on a stand
cyl("hp_stand", 0.012, 0.32, sx + 0.3, 0.97, sz + 0.35, M["steel_dark"], T, 8)
cyl("hp_base", 0.06, 0.015, sx + 0.3, 0.81, sz + 0.35, M["steel_dark"], T, 16)
torus("headphones_band", 0.11, 0.014, sx + 0.3, 1.16, sz + 0.35, M["black"], T, rot=(0, math.pi / 2, 0))
for d in (-0.11, 0.11):
    cyl(f"hp_cup_{d}", 0.05, 0.045, sx + 0.3, 1.08, sz + 0.35 + d, M["black"], T, 20, rot=(math.pi / 2, 0, 0))
# condenser mic on a stand with a pop filter
mx, mz = sx + 1.6, sz - 1.3
cyl("mic_stand", 0.012, 1.55, mx, 0.78, mz, M["steel_dark"], T, 10)
cyl("mic_base", 0.22, 0.03, mx, 0.015, mz, M["steel_dark"], T, 24)
cyl("mic_body", 0.035, 0.17, mx, 1.64, mz, M["chrome"], T, 20)
cyl("mic_grille", 0.038, 0.06, mx, 1.75, mz, M["chrome"], T, 20)
torus("pop_filter", 0.08, 0.006, mx + 0.16, 1.68, mz, M["black"], T, rot=(0, math.pi / 2, 0))
prop("sofa_03", sx + 0.4, 0, sz + 3.6, T, yaw=90)
prop("boombox", sx + 0.6, 0, sz - 2.4, T, yaw=60)
plane("onair", 1.6, 0.4, -RX + 0.03, 4.6, sz, "e", picture("onair", "sign_onair.png", 6.0, 0.3, False), T)
prop("industrial_wall_lamp", -RX + 0.05, 3.2, sz - 3.5, T, yaw=-90)

# ================================================================ POSTER WALL
P = C["WALL"]
for i in range(6):
    pz, py = -12 + i * 1.75 + (i % 2) * 0.15, 2.3 + (i % 2) * 0.5
    plane(f"poster_{i}", 1.45, 2.05, RX - 0.02, py, pz, "w", picture(f"pst_{i}", f"poster_{i}.png", 0, 0.95), P, tilt=random.uniform(-0.03, 0.03))
    plane(f"poster_old_{i}", 1.45, 2.05, RX - 0.012, py + 0.6, pz + 0.5, "w", picture(f"pst_old_{i}", f"poster_{(i + 2) % 6}.png", 0, 1.0, True, 0.55), P, tilt=0.05)
prop("spray_paint_bottles", RX - 0.6, 0, -6.0, P, yaw=-80)
prop("metal_trash_can", RX - 0.5, 0, -1.6, P)
prop("trashbag", RX - 0.9, 0, -1.0, P, yaw=40)

# ================================================================ REC CORNER
R = C["REC"]
for nm, w, d, x, z in (("key", 4.8, 0.06, 17.6, 3.3), ("key2", 4.8, 0.06, 17.6, 6.7), ("ft", 0.06, 3.4, 15.2, 5)):
    plane(f"court_{nm}", w, d, x, 0.004, z, "up", M["line"], R)
hx, hy, hz = RX - 0.95, 3.05, 5
box("backboard", 0.04, 1.05, 1.8, RX - 0.5, 3.55, hz, M["board"], R)
box("backboard_square", 0.045, 0.45, 0.6, RX - 0.5, 3.3, hz, M["rim"], R)
box("hoop_arm", 0.5, 0.06, 0.06, RX - 0.25, 3.25, hz, M["steel_dark"], R)
torus("rim", 0.23, 0.012, hx, hy, hz, M["rim"], R)
net = cyl("net", 0.23, 0.42, hx, hy - 0.21, hz, M["net"], R, 16, r2=0.15)
wf = net.modifiers.new("wire", "WIREFRAME")
wf.thickness = 0.008
sphere("ball", 0.12, 15.6, 0.12, 4.2, flat("ball", (0.55, 0.18, 0.05), 0.6), R)
# heavy bag from the truss
cyl("bag_chain", 0.01, H - 1.6 - 2.3, 12, (H - 1.6 + 2.3) / 2, 10.5, M["chrome"], R, 6)
cyl("bag", 0.28, 1.2, 12, 1.7, 10.5, M["leather"], R, 32)
cyl("bag_cap", 0.2, 0.08, 12, 2.33, 10.5, M["leather"], R, 32)
# TV on a crate with the console, sofa facing it
prop("wooden_crate_01", 16.5, 0, RZ - 0.7, R, yaw=0)
cs = size("wooden_crate_01")
prop("television_02", 16.5, cs.z, RZ - 0.75, R, yaw=180)
prop("gaming_console", 15.9, cs.z, RZ - 0.6, R, yaw=170, scale=0.9)
prop("gamepad", 16.2, 0.45, RZ - 3.0, R, yaw=30)
prop("Sofa_01", 16.5, 0, RZ - 3.4, R, yaw=0)
prop("old_tyre", 18.8, 0, 12.2, R, yaw=20)
prop("old_tyre", 18.9, 0.25, 12.3, R, yaw=70)
plane("scoreboard", 2.2, 0.8, RX - 0.04, 5.2, hz, "w", picture("score", "screen_clocks.png", 2.0, 0.3, False), R)

# ================================================================ DOCK
D = C["DOCK"]
for pi, (px, pz) in enumerate(((-17.5, 7), (-17.5, 10.5), (-14, 11.8))):
    box(f"pallet_{pi}", 1.2, 0.14, 1.0, px, 0.07, pz, M["planks"], D)
    for i in range(6 + pi):
        prop("cardboard_box_01", px - 0.3 + (i % 2) * 0.6, 0.14 + (i // 4) * 0.42, pz - 0.24 + ((i // 2) % 2) * 0.48, D, yaw=random.uniform(-6, 6))
for k in range(4):
    prop("wooden_crate_02", -19.2, k * 0.0, 2.8 + k * 1.3, D, yaw=random.uniform(80, 100))
prop("old_military_crate", -12.6, 0, 9.8, D, yaw=25)
prop("plastic_crate_01", -10.8, 0, 11.6, D, yaw=10)
prop("hand_truck", -9.5, 0, 12.2, D, yaw=-30)
prop("steel_frame_shelves_02", -19.4, 0, -8.5, D, yaw=90)
prop("worn_metal_rack", -13, 0, 6, D, yaw=0)
prop("tool_cart", -8.8, 0, 6.0, D, yaw=40)
prop("utility_box_01", -9.0, 1.6, RZ - 0.15, D, yaw=180)
prop("power_box_01", -RX + 0.1, 1.8, 0.5, D, yaw=-90)
prop("rollershutter_door", -3.5, 4.2, RZ - 0.1, D, yaw=180)
plane("dispatch", 4.6, 2.2, -3.5, 0.006, RZ - 1.4, "up", picture("dispatch", "dispatch.png", 0, 0.9), D)
plane("manifest", 2.0, 1.25, -8.3, 2.4, RZ - 0.04, "n", picture("manifest", "screen_ops.png", 1.5, 0.4, False), D)
prop("flood_lights", -6.8, 0, RZ - 1.2, D, yaw=200)

# ================================================================ GRAFFITI and dressing
G = C["DRESSING"]
tags = [(12, 3.2, RZ - 0.01, "n", 5), (-12, 4.6, RZ - 0.01, "n", 6), (-RX + 0.01, 4.6, 8, "e", 5), (7.5, 2.0, 2 + 0.25, "s", 1.9), (-7.5, 2.3, -6 + 0.25, "s", 1.9), (-7.5 + 0.25, 1.8, 8.5, "e", 1.9), (7.5 - 0.25, 2.2, -6, "w", 1.9), (RX - 0.01, 7.0, -4, "w", 6)]
for i, (x, y, z, f, wd) in enumerate(tags):
    plane(f"tag_{i}", wd, wd / 2, x, y, z, f, picture(f"tag_{i}", f"tag_{i}.png", 0, 0.8), G)
plane("mural", 6, 6, 3, 6.5, RZ - 0.01, "n", picture("mural", "mural.png", 0.4, 0.8), G)
prop("modular_airduct_circular_01", 0, H - 2.4, -RZ + 0.6, G, yaw=0)
prop("modular_industrial_pipes_01", -RX + 0.4, 2.5, -10, G, yaw=90)
prop("security_camera_01", RX - 0.3, 7.5, RZ - 0.3, G, yaw=45)
prop("caged_hanging_light", -6.5, H - 2.2, RZ - 1.0, G)

# ================================================================ CAMERAS (focus points)
CAM = C["CAMERAS"]
FOCUS = {
    "entrance": ((0, 1.65, 11.0), (0, 2.6, -8)),
    "warroom": ((0, 1.65, -3.6), (0, 4.5, -14)),
    "studio": ((-14.6, 1.6, -2.5), (-20, 1.4, -2.5)),
    "wall": ((15.6, 1.6, -7.0), (20, 2.4, -7.5)),
    "rec": ((12.8, 1.6, 6.0), (20, 2.4, 6.5)),
    "dock": ((-10.5, 1.6, 7.5), (-18, 1.0, 10)),
}
for name, (pos, look) in FOCUS.items():
    cd = bpy.data.cameras.new(f"cam_{name}")
    cd.lens_unit = "FOV"
    cd.angle = math.radians(90)
    cd.clip_start = 0.05
    co = bpy.data.objects.new(f"cam_{name}", cd)
    CAM.objects.link(co)
    co.location = B(*pos)
    co.rotation_euler = (B(*look) - co.location).to_track_quat("-Z", "Y").to_euler()
    co["focus"] = name

# ================================================================ render settings (EEVEE)
sc.render.engine = "BLENDER_EEVEE"
ee = sc.eevee
for attr, val in (("use_raytracing", True), ("use_shadows", True), ("taa_render_samples", 64), ("use_volumetric_shadows", True), ("volumetric_tile_size", "4"), ("volumetric_samples", 48), ("volumetric_end", 45.0), ("fast_gi_method", "GLOBAL_ILLUMINATION")):
    try:
        setattr(ee, attr, val)
    except Exception:
        pass
sc.view_settings.view_transform = "AgX"
sc.view_settings.look = "AgX - Medium High Contrast"
sc.view_settings.exposure = 0.6
sc.render.film_transparent = False
os.makedirs(os.path.join(ROOT, "blender"), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, "blender", "hq-real.blend"))
