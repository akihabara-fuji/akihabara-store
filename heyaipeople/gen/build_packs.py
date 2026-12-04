import bpy, sys, os, json, math, shutil
from mathutils import Vector
sys.path.insert(0, os.path.dirname(__file__))
import assets

ROOT = "/home/claude/hap/out"
FAST = "--fast" in sys.argv

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    assets._mats.clear()
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 8 if FAST else 48
    sc.cycles.use_denoising = True
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("W"); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (0.05, 0.05, 0.052, 1); bg.inputs[1].default_value = 0.9
    return sc

def tris(o):
    me = o.data; me.calc_loop_triangles(); return len(me.loop_triangles)

def bbox(objs):
    pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return mn, mx

def stage(sc):
    """ground + lights + camera (created once per render)"""
    for n in ("Ground", "Sun", "Fill", "Cam"):
        if n in bpy.data.objects: bpy.data.objects.remove(bpy.data.objects[n])
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, 0))
    g = bpy.context.active_object; g.name = "Ground"
    m = bpy.data.materials.get("GroundMat") or bpy.data.materials.new("GroundMat"); m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.085, 0.085, 0.09, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
    g.data.materials.append(m)
    sd = bpy.data.lights.new("Sun", "SUN"); sd.energy = 3.2; sd.angle = 0.2; sd.color = (1, 0.93, 0.85)
    s = bpy.data.objects.new("Sun", sd); s.rotation_euler = (math.radians(50), 0, math.radians(35)); sc.collection.objects.link(s)
    fd = bpy.data.lights.new("Fill", "SUN"); fd.energy = 0.8; fd.color = (0.7, 0.8, 1.0)
    f = bpy.data.objects.new("Fill", fd); f.rotation_euler = (math.radians(60), 0, math.radians(-140)); sc.collection.objects.link(f)
    cd = bpy.data.cameras.new("Cam"); cd.lens = 50
    c = bpy.data.objects.new("Cam", cd); sc.collection.objects.link(c); sc.camera = c
    return c

def frame(cam, objs, w, h, tilt=0.55, fit=None):
    bpy.context.view_layer.update()
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    mn, mx = bbox(objs); ctr = (mn + mx) / 2
    d = Vector((0.9, -1.25, tilt)).normalized()
    cam.data.sensor_fit = "HORIZONTAL"
    hf = cam.data.angle_x if hasattr(cam.data, "angle_x") else cam.data.angle
    vf = 2 * math.atan(math.tan(hf / 2) * h / w)
    fov = min(hf, vf)
    r = max((mx - mn).length / 2, 0.25)
    dist = r / math.sin(fov / 2) * (fit or (0.82 if len(objs) > 1 else 0.95))
    cam.location = ctr + d * dist
    cam.rotation_euler = (ctr - cam.location).to_track_quat("-Z", "Y").to_euler()

def render(path, w, h, cam, objs, tilt=0.55, fit=None):
    frame(cam, objs, w, h, tilt, fit)
    sc = bpy.context.scene
    sc.render.image_settings.file_format = "PNG"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)

def layout(objs, cols):
    widths = [max(o.dimensions.x, o.dimensions.y) for o in objs]
    gap = 0.35; x = y = 0; rowh = 0; rows = []
    cur = []
    for o, wd in zip(objs, widths):
        cur.append((o, wd))
        if len(cur) == cols: rows.append(cur); cur = []
    if cur: rows.append(cur)
    yoff = 0
    for r in rows:
        tot = sum(wd for _, wd in r) + gap * (len(r) - 1); x = -tot / 2
        depth = max(wd for _, wd in r)
        for o, wd in r:
            o.location = (x + wd / 2, yoff, 0); x += wd + gap
        yoff += depth + gap

def build(slug, builders, title, free=False):
    out = os.path.join(ROOT, slug)
    if "--overview-only" not in sys.argv: shutil.rmtree(out, ignore_errors=True)
    for d in ("GLB", "FBX", "previews"): os.makedirs(os.path.join(out, d), exist_ok=True)
    sc = reset()
    objs = [b() for b in builders]
    items = []
    for o in objs:
        bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
        o.location = (0, 0, 0)
        bpy.ops.export_scene.gltf(filepath=os.path.join(out, "GLB", o.name + ".glb"), use_selection=True, export_format="GLB", export_yup=True)
        bpy.ops.export_scene.fbx(filepath=os.path.join(out, "FBX", o.name + ".fbx"), use_selection=True, apply_scale_options="FBX_SCALE_ALL", object_types={"MESH"}, path_mode="COPY")
        d = o.dimensions
        items.append({"name": o.name, "tris": tris(o), "size_m": [round(d.x, 2), round(d.y, 2), round(d.z, 2)]})
    layout(objs, 5 if (len(objs) > 6 or free) else 3)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, f"{slug}.blend"), compress=True)
    cam = stage(sc)
    P = os.path.join(out, "previews")
    render(os.path.join(P, "01-overview.png"), 1600, 1200, cam, objs, 0.75, 0.8)
    render(os.path.join(P, "og.png"), 1200, 630, cam, objs, 0.65, 0.8)
    layout(objs, 3)
    render(os.path.join(P, "pin.png"), 1000, 1500, cam, objs, 0.9, 0.98)
    layout(objs, 5 if (len(objs) > 6 or free) else 3)
    if not free and "--overview-only" not in sys.argv:
        # close-ups: hide others, render each of first 6 assets alone at origin
        for i, o in enumerate(objs[:6 if len(objs) >= 6 else len(objs)]):
            saved = [(x, x.location.copy()) for x in objs]
            for x in objs: x.hide_render = x is not o
            loc = o.location.copy(); o.location = (0, 0, 0)
            render(os.path.join(P, f"{i + 2:02d}-{o.name}.png"), 1200, 900, cam, [o], 0.5)
            o.location = loc
            for x in objs: x.hide_render = False
    json.dump({"slug": slug, "title": title, "items": items}, open(os.path.join(out, "manifest.json"), "w"), indent=1)
    print("BUILT", slug, len(items), sum(i["tris"] for i in items))

if __name__ == "__main__":
    only = [a for a in sys.argv if a.startswith("pack=")]
    todo = [("medieval-village", assets.PACKS["medieval-village"], "Low Poly Medieval Village Props", False),
            ("autumn-forest", assets.PACKS["autumn-forest"], "Low Poly Autumn Forest Kit", False),
            ("dungeon-props", assets.PACKS["dungeon-props"], "Low Poly Dungeon Props", False),
            ("free-starter", assets.FREE, "Free Low Poly Starter Pack", True)]
    for slug, b, t, f in todo:
        if only and f"pack={slug}" not in only: continue
        build(slug, b, t, f)
