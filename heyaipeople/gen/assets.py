"""Procedural low-poly asset generator (Blender bpy). Each builder returns one joined object
with origin at bottom-center, Y-up on export. Materials are flat colors (Principled, rough)."""
import bpy, bmesh, math, random
from mathutils import Vector

PAL = {
  "wood": (0.42, 0.24, 0.12), "wood_d": (0.26, 0.14, 0.07), "wood_l": (0.62, 0.40, 0.22),
  "metal": (0.30, 0.31, 0.34), "gold": (0.95, 0.66, 0.18), "stone": (0.52, 0.50, 0.48),
  "stone_d": (0.33, 0.32, 0.31), "hay": (0.86, 0.70, 0.32), "cloth": (0.70, 0.58, 0.42),
  "leaf_o": (0.93, 0.45, 0.12), "leaf_r": (0.72, 0.20, 0.10), "leaf_y": (0.96, 0.70, 0.18),
  "bark": (0.30, 0.20, 0.14), "cap": (0.80, 0.22, 0.12), "stem": (0.92, 0.86, 0.74),
  "flame": (1.0, 0.55, 0.12), "glass": (0.30, 0.45, 0.85), "roof": (0.55, 0.22, 0.14),
  "cork": (0.65, 0.48, 0.30), "glow": (1.0, 0.62, 0.22),
}
_mats = {}
def mat(name):
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = PAL[name]
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = 0.85
    if name in ("flame", "glow"):
        b.inputs["Emission Color"].default_value = (*c, 1)
        b.inputs["Emission Strength"].default_value = 0.7 if name == "glow" else 2.0
    if name in ("metal", "gold"):
        b.inputs["Metallic"].default_value = 0.6; b.inputs["Roughness"].default_value = 0.45
    m.diffuse_color = (*c, 1)
    _mats[name] = m
    return m

def _new(op, m, loc=(0,0,0), rot=(0,0,0), scale=(1,1,1), **kw):
    op(location=loc, rotation=rot, **kw)
    o = bpy.context.active_object
    o.scale = scale
    o.data.materials.clear(); o.data.materials.append(mat(m))
    return o

def box(m, loc, size): return _new(bpy.ops.mesh.primitive_cube_add, m, loc=loc, scale=(size[0]/2, size[1]/2, size[2]/2), size=1.0*2)
def cyl(m, loc, r, h, v=8, rot=(0,0,0)): return _new(bpy.ops.mesh.primitive_cylinder_add, m, loc=loc, rot=rot, vertices=v, radius=r, depth=h)
def cone(m, loc, r1, r2, h, v=8, rot=(0,0,0)): return _new(bpy.ops.mesh.primitive_cone_add, m, loc=loc, rot=rot, vertices=v, radius1=r1, radius2=r2, depth=h)
def ico(m, loc, r, sub=1, scale=(1,1,1), jitter=0.0, seed=1):
    o = _new(bpy.ops.mesh.primitive_ico_sphere_add, m, loc=loc, subdivisions=sub, radius=r)
    o.scale = scale
    if jitter:
        rnd = random.Random(seed)
        for v in o.data.vertices:
            v.co += Vector((rnd.uniform(-1,1), rnd.uniform(-1,1), rnd.uniform(-1,1))) * jitter * r
    return o
def torus(m, loc, R, r, rot=(0,0,0), seg=10):
    return _new(bpy.ops.mesh.primitive_torus_add, m, loc=loc, rot=rot, major_radius=R, minor_radius=r, major_segments=seg, minor_segments=4)

def finish(parts, name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
        bpy.context.view_layer.objects.active = p
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.active_object
    o.name = name; o.data.name = name
    bpy.ops.object.shade_flat()
    # origin to bottom center
    bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
    minz = min(v.z for v in bb); cx = sum(v.x for v in bb)/8; cy = sum(v.y for v in bb)/8
    bpy.context.scene.cursor.location = (cx, cy, minz)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    o.location = (0, 0, 0)
    bpy.context.scene.cursor.location = (0, 0, 0)
    return o

# ---------------- Medieval village ----------------
def barrel():
    p = [cyl("wood", (0,0,0.5), 0.38, 1.0, 10)]
    for z in (0.15, 0.5, 0.85): p.append(torus("metal", (0,0,z), 0.39, 0.025))
    return finish(p, "Barrel")
def crate():
    p = [box("wood_l", (0,0,0.4), (0.78,0.78,0.78))]
    t = 0.07
    for x in (-0.37, 0.37):
        for y in (-0.37, 0.37): p.append(box("wood_d", (x,y,0.4), (t,t,0.82)))
    for z in (0.03, 0.77):
        for x in (-0.37, 0.37): p.append(box("wood_d", (x,0,z), (t,0.82,t)))
        for y in (-0.37, 0.37): p.append(box("wood_d", (0,y,z), (0.82,t,t)))
    return finish(p, "Crate")
def fence():
    p = [box("wood", (x,0,0.5), (0.1,0.1,1.0)) for x in (-0.9, 0, 0.9)]
    p += [box("wood_l", (0,0,z), (2.0,0.06,0.12)) for z in (0.35, 0.75)]
    return finish(p, "Fence")
def well():
    p = [cyl("stone", (0,0,0.35), 0.75, 0.7, 10), cyl("stone_d", (0,0,0.71), 0.6, 0.04, 10)]
    p += [box("wood", (x,0,1.1), (0.1,0.1,1.5)) for x in (-0.65, 0.65)]
    p.append(cyl("wood_d", (0,0,1.55), 0.06, 1.4, 6, rot=(0, math.pi/2, 0)))
    p.append(cone("roof", (0,0,2.05), 1.05, 0.0, 0.6, 4, rot=(0,0,math.pi/4)))
    return finish(p, "Well")
def lantern_post():
    p = [cyl("wood_d", (0,0,1.1), 0.06, 2.2, 6), box("wood_d", (0.25,0,2.1), (0.5,0.06,0.06))]
    p += [box("metal", (0.45,0,1.88), (0.2,0.2,0.24)), box("glow", (0.45,0,1.88), (0.16,0.21,0.18))]
    p.append(cone("metal", (0.45,0,2.05), 0.16, 0.0, 0.12, 4, rot=(0,0,math.pi/4)))
    return finish(p, "LanternPost")
def bench():
    p = [box("wood_l", (0,0,0.45), (1.6,0.42,0.08))]
    p += [box("wood", (x,0,0.21), (0.1,0.38,0.42)) for x in (-0.65, 0.65)]
    return finish(p, "Bench")
def sack():
    p = [ico("cloth", (0,0,0.32), 0.32, 1, scale=(1,1,1.15), jitter=0.06, seed=3)]
    p.append(cone("cloth", (0,0,0.72), 0.09, 0.14, 0.14, 6))
    return finish(p, "Sack")
def hay_bale():
    return finish([cyl("hay", (0,0,0.45), 0.45, 1.0, 10, rot=(math.pi/2,0,0))], "HayBale")
def table():
    p = [box("wood_l", (0,0,0.78), (1.6,0.9,0.08))]
    p += [box("wood", (x,y,0.37), (0.09,0.09,0.74)) for x in (-0.7,0.7) for y in (-0.36,0.36)]
    return finish(p, "Table")
def cart():
    p = [box("wood", (0,0,0.62), (1.5,0.9,0.3)), box("wood_l", (0,0,0.48), (1.55,0.95,0.04))]
    for y in (-0.52, 0.52):
        p.append(cyl("wood_d", (0,y,0.42), 0.42, 0.08, 10, rot=(math.pi/2,0,0)))
        p.append(cyl("metal", (0,y,0.42), 0.08, 0.1, 6, rot=(math.pi/2,0,0)))
    p += [box("wood_d", (1.3,y,0.62), (1.2,0.06,0.06)) for y in (-0.35, 0.35)]
    return finish(p, "Cart")

# ---------------- Autumn forest ----------------
def pine_tree():
    p = [cyl("bark", (0,0,0.4), 0.12, 0.8, 6)]
    for i,(z,r) in enumerate(((0.95,0.8),(1.55,0.62),(2.1,0.42))):
        p.append(cone("leaf_r" if i==1 else "leaf_o", (0,0,z), r, 0.0, 0.9, 7))
    return finish(p, "PineTree")
def round_tree():
    p = [cyl("bark", (0,0,0.6), 0.13, 1.2, 6)]
    p.append(ico("leaf_o", (0,0,1.65), 0.8, 1, jitter=0.12, seed=7))
    return finish(p, "RoundTree")
def tall_tree():
    p = [cyl("bark", (0,0,0.9), 0.11, 1.8, 6)]
    p.append(ico("leaf_y", (0,0,1.9), 0.6, 1, scale=(1,1,1.3), jitter=0.12, seed=11))
    p.append(ico("leaf_o", (0.25,0.1,2.5), 0.42, 1, jitter=0.12, seed=12))
    return finish(p, "TallTree")
def rock(i):
    s = [(0.55,(1.2,1,0.8)),(0.4,(1,1.3,0.7)),(0.9,(1.3,1.1,0.75))][i]
    o = ico("stone", (0,0,s[0]*0.6), s[0], 1, scale=s[1], jitter=0.18, seed=20+i)
    return finish([o], f"Rock{'ABC'[i]}")
def bush():
    p = [ico("leaf_r", (x,y,0.35), r, 1, jitter=0.12, seed=30+k) for k,(x,y,r) in enumerate(((0,0,0.42),(0.35,0.1,0.3),(-0.3,-0.1,0.32)))]
    return finish(p, "Bush")
def stump():
    return finish([cyl("bark", (0,0,0.25), 0.32, 0.5, 8), cyl("wood_l", (0,0,0.505), 0.28, 0.02, 8)], "Stump")
def log():
    p = [cyl("bark", (0,0,0.22), 0.22, 1.6, 8, rot=(0, math.pi/2, 0))]
    p += [cyl("wood_l", (x,0,0.22), 0.18, 0.02, 8, rot=(0, math.pi/2, 0)) for x in (-0.805, 0.805)]
    return finish(p, "Log")
def mushroom():
    p = [cyl("stem", (0,0,0.18), 0.06, 0.36, 6), cone("cap", (0,0,0.42), 0.24, 0.05, 0.16, 8)]
    return finish(p, "Mushroom")
def leaf_pile():
    p = [cone(["leaf_o","leaf_r","leaf_y"][k%3], (x,y,0.08), 0.35-k*0.04, 0.05, 0.16, 7) for k,(x,y) in enumerate(((0,0),(0.3,0.2),(-0.25,0.15),(0.1,-0.28)))]
    return finish(p, "LeafPile")

# ---------------- Dungeon ----------------
def chest():
    p = [box("wood", (0,0,0.25), (0.9,0.55,0.5)), cyl("wood_l", (0,0,0.5), 0.275, 0.94, 8, rot=(0, math.pi/2, 0))]
    p += [box("metal", (x,0,0.38), (0.06,0.6,0.78)) for x in (-0.33, 0.33)]
    p.append(box("gold", (0,-0.29,0.46), (0.12,0.04,0.14)))
    return finish(p, "Chest")
def pillar():
    p = [box("stone_d", (0,0,0.1), (0.8,0.8,0.2)), cyl("stone", (0,0,1.3), 0.28, 2.2, 8), box("stone_d", (0,0,2.5), (0.8,0.8,0.2))]
    return finish(p, "Pillar")
def broken_pillar():
    p = [box("stone_d", (0,0,0.1), (0.8,0.8,0.2)), cyl("stone", (0,0,0.6), 0.28, 0.8, 8)]
    p += [ico("stone", (x,y,0.1), r, 0, jitter=0.2, seed=40+k) for k,(x,y,r) in enumerate(((0.6,0.2,0.16),(0.45,-0.45,0.12),(-0.55,0.4,0.1)))]
    return finish(p, "BrokenPillar")
def torch():
    p = [box("metal", (0,0.06,0.9), (0.12,0.04,0.3)), cyl("wood_d", (0,-0.05,1.0), 0.035, 0.5, 6, rot=(0.35,0,0))]
    p.append(cone("flame", (0,-0.14,1.32), 0.08, 0.0, 0.24, 6))
    return finish(p, "WallTorch")
def wall_block():
    p = []
    for row in range(4):
        off = 0.25 if row % 2 else 0
        for col in range(4):
            x = -0.75 + col*0.5 + off
            if x > 0.8: continue
            w = 0.48 if x < 0.76 else 0.23
            p.append(box("stone" if (row+col)%2 else "stone_d", (x - (0.125 if w<0.4 else 0),0,0.25+row*0.5), (w,0.4,0.48)))
    return finish(p, "WallSegment")
def floor_tile():
    p = [box("stone" if (i+j)%2 else "stone_d", (-0.5+i,-0.5+j,0.05), (0.96,0.96,0.1)) for i in range(2) for j in range(2)]
    return finish(p, "FloorTile")
def potion():
    p = [ico("glass", (0,0,0.13), 0.13, 1), cyl("glass", (0,0,0.3), 0.04, 0.12, 6), cyl("cork", (0,0,0.38), 0.045, 0.05, 6)]
    return finish(p, "Potion")
def coin_pile():
    p = [cone("gold", (0,0,0.09), 0.32, 0.06, 0.18, 10)]
    p += [cyl("gold", (x,y,0.01), 0.06, 0.02, 8) for x,y in ((0.38,0.1),(-0.35,0.2),(0.2,-0.36))]
    return finish(p, "CoinPile")
def door():
    p = [box("wood", (0,0,1.1), (1.1,0.12,2.2))]
    p += [box("metal", (0,-0.07,z), (1.12,0.03,0.1)) for z in (0.5, 1.7)]
    p.append(torus("metal", (0.35,-0.1,1.1), 0.07, 0.015, rot=(math.pi/2,0,0), seg=8))
    return finish(p, "Door")

PACKS = {
  "medieval-village": [barrel, crate, fence, well, lantern_post, bench, sack, hay_bale, table, cart],
  "autumn-forest": [pine_tree, round_tree, tall_tree, lambda: rock(0), lambda: rock(1), lambda: rock(2), bush, stump, log, mushroom, leaf_pile],
  "dungeon-props": [chest, pillar, broken_pillar, torch, wall_block, floor_tile, potion, coin_pile, door],
}
FREE = [barrel, crate, pine_tree, lambda: rock(0), chest]
