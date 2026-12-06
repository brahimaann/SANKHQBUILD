"""Render the six cube faces for every focus camera (cam_*) in hq-real.blend.

Run headless so Blender stays usable:
    blender -b hq-real.blend --python render_cubes.py -- [face_px] [samples] [only_focus,...]
Writes exports/cubes/<focus>/<face>.jpg. Each face is rendered slightly wider than 90 degrees
(OVERSCAN) so the web viewer can crop away edge artefacts; it crops by the same amount.
Face directions are in three.js terms (x east, y up, z south); see src/focus.ts.
"""
import bpy, sys, os, math, json, time
from mathutils import Vector, Matrix

ROOT = r"C:\Users\brahi\Desktop\sanktuary-hq"
OUT = os.path.join(ROOT, "exports", "cubes")
args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
FACE = int(args[0]) if len(args) > 0 else 1280
SAMPLES = int(args[1]) if len(args) > 1 else 24
ONLY = set(args[2].split(",")) if len(args) > 2 and args[2] else None
OVERSCAN = 1.0625

FACES = {
    "px": ((1, 0, 0), (0, 1, 0)),
    "nx": ((-1, 0, 0), (0, 1, 0)),
    "py": ((0, 1, 0), (0, 0, 1)),
    "ny": ((0, -1, 0), (0, 0, -1)),
    "pz": ((0, 0, 1), (0, 1, 0)),
    "nz": ((0, 0, -1), (0, 1, 0)),
}


def B(v):
    return Vector((v[0], -v[2], v[1]))


sc = bpy.context.scene
sc.render.resolution_x = sc.render.resolution_y = int(FACE * OVERSCAN)
sc.render.resolution_percentage = 100
sc.eevee.taa_render_samples = SAMPLES
sc.render.image_settings.file_format = "JPEG"
sc.render.image_settings.quality = 88
log = {}
cams = [o for o in bpy.data.objects if o.type == "CAMERA" and o.name.startswith("cam_")]
for cam in cams:
    name = cam.name[4:]
    if ONLY and name not in ONLY:
        continue
    cam.data.lens_unit = "FOV"
    cam.data.angle = 2 * math.atan(OVERSCAN)
    cam.data.sensor_fit = "HORIZONTAL"
    sc.camera = cam
    loc = cam.location.copy()
    os.makedirs(os.path.join(OUT, name), exist_ok=True)
    for face, (d, u) in FACES.items():
        fwd, up = B(d), B(u)
        right = fwd.cross(up)
        rot = Matrix((right, up, -fwd)).transposed()
        cam.matrix_world = Matrix.Translation(loc) @ rot.to_4x4()
        sc.render.filepath = os.path.join(OUT, name, face + ".jpg")
        t = time.time()
        bpy.ops.render.render(write_still=True)
        log[f"{name}/{face}"] = round(time.time() - t, 1)
        json.dump(log, open(os.path.join(OUT, "_log.json"), "w"), indent=1)
    cam.location = loc
log["done"] = True
json.dump(log, open(os.path.join(OUT, "_log.json"), "w"), indent=1)
