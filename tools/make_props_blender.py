"""V31 (FB-1) — original warung kitchen/dining props authored in Blender, exported as GLB.

Run:  blender --background --factory-startup --python tools/make_props_blender.py
Out:  assets/props/<id>.glb + assets/props/manifest.json
All geometry is built here from Blender primitives (no imported/third-party art). License CC0.
Blender is Z-up/front -Y; the glTF exporter converts to Y-up/front +Z. Pivot = base centre at origin.
Props are hero-scaled (~1.2-1.4x real) so they read at the default ~34 px/m game camera.
"""
import bpy, bmesh, hashlib, json, math, os, sys
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
OUT = os.path.join(ROOT, 'assets', 'props')
PAL = {  # docs/ART-BIBLE.md
    'cream': '#EEE9DF', 'white': '#F4F0E6', 'sage': '#788E78', 'wood': '#A48365', 'woodDeep': '#7B604A',
    'blue': '#647C90', 'gold': '#D9B36C', 'charcoal': '#303A36', 'metal': '#A9B7B2', 'diamond': '#86B9D6',
    'lpg': '#7E9A6C', 'rice': '#F3EEE1', 'nasigoreng': '#C4874A', 'mie': '#D6A85C', 'egg': '#FAF1D9', 'yolk': '#E0A93E',
    'omelette': '#E2BE5E', 'cucumber': '#8DAA7A', 'kerupuk': '#EAD7A4', 'sambal': '#A94E36', 'coffee': '#4E3426',
    'tempe': '#B98E55', 'broth': '#C99A5C', 'scallion': '#7FA066', 'flame': '#E89A48', 'flameCore': '#F2D08A',
    'steam': '#F7F3EA', 'water': '#86B9D6', 'stain': '#B8946A'
}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c] + [1.0]


_mats = {}


def mat(key, rough=0.75, metal=0.0, emit=False):
    name = key + ('_emit' if emit else '')
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = lin(PAL[key])
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        bsdf.inputs['Emission Color'].default_value = lin(PAL[key])
        bsdf.inputs['Emission Strength'].default_value = 1.0
    _mats[name] = m
    return m


def _fin(o, m):
    o.data.materials.clear()
    o.data.materials.append(m)
    return o


def cyl(r, h, z=0.0, x=0.0, y=0.0, m=None, v=16, sx=1.0, sy=1.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=v, radius=r, depth=h, location=(x, y, z + h / 2))
    o = bpy.context.object
    o.scale = (sx, sy, 1)
    return _fin(o, m)


def cone(r1, r2, h, z=0.0, x=0.0, y=0.0, m=None, v=12):
    bpy.ops.mesh.primitive_cone_add(vertices=v, radius1=r1, radius2=r2, depth=h, location=(x, y, z + h / 2))
    return _fin(bpy.context.object, m)


def cube(sx, sy, sz, x=0.0, y=0.0, z=0.0, m=None, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z + sz / 2), rotation=rot)
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        b = o.modifiers.new('bevel', 'BEVEL')
        b.width, b.segments = bevel, 2
    return _fin(o, m)


def blob(r, sz, x=0.0, y=0.0, z=0.0, m=None, seg=12, rings=6, sxy=(1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=(x, y, z))
    o = bpy.context.object
    o.scale = (sxy[0], sxy[1], sz)
    return _fin(o, m)


def torus(R, r, z=0.0, x=0.0, y=0.0, m=None, maj=20, mnr=6, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=maj, minor_segments=mnr, major_radius=R, minor_radius=r, location=(x, y, z), rotation=rot)
    return _fin(bpy.context.object, m)


def bowl(r, depth, z, m_out, m_in=None, seg=18, thick=0.01):
    """Open hemispherical shell (wok / basin / mangkok)."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=8, radius=r, location=(0, 0, 0))
    o = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z > 1e-4], context='VERTS')
    bm.to_mesh(o.data)
    bm.free()
    o.scale = (1, 1, depth / r)
    o.location = (0, 0, z + depth)
    sol = o.modifiers.new('solid', 'SOLIDIFY')
    sol.thickness = thick
    sol.material_offset = 1
    o.data.materials.append(m_out)
    o.data.materials.append(m_in or m_out)
    return o


# ---------- reusable compositions ----------
def plate(r=0.15):
    cyl(r * 0.62, 0.012, 0, m=mat('white', 0.4), v=20)
    cone(r * 0.62, r, 0.022, 0.008, m=mat('white', 0.4), v=20)
    torus(r * 0.985, 0.006, 0.03, m=mat('blue', 0.5), maj=20, mnr=3)
    return 0.026  # food rests at this height


def wok_shell(r=0.24):
    bowl(r, r * 0.42, 0.0, mat('charcoal', 0.45, 0.6), mat('metal', 0.4, 0.6), thick=0.008)
    cube(0.24, 0.035, 0.03, x=r + 0.1, z=r * 0.36, m=mat('woodDeep'), bevel=0.008)  # long wooden handle (+X)
    torus(0.035, 0.008, r * 0.42, x=-r - 0.02, m=mat('charcoal', 0.45, 0.6), rot=(math.pi / 2, 0, 0), maj=10, mnr=4)
    return r * 0.42


def rice_mound(key, z, r=0.085, x=-0.015, y=0.0):
    blob(r, 0.48, x=x, y=y, z=z + r * 0.18, m=mat(key, 0.9), seg=12, rings=6)


def fried_egg(z, x=0.06, y=-0.03):
    cyl(0.05, 0.008, z, x=x, y=y, m=mat('egg', 0.6), v=12, sx=1.15)
    blob(0.022, 0.5, x=x + 0.005, y=y, z=z + 0.01, m=mat('yolk', 0.5), seg=8, rings=4)


def garnish(z, kerupuk=True, sambal=True):
    for i in range(2):
        cyl(0.018, 0.008, z, x=-0.075 + i * 0.03, y=0.085, m=mat('cucumber'), v=8)
    if kerupuk:
        b = cyl(0.045, 0.006, z + 0.03, x=0.075, y=0.07, m=mat('kerupuk', 0.9), v=10)
        b.rotation_euler = (0.5, 0.2, 0)
    if sambal:
        blob(0.016, 0.6, x=0.1, y=-0.075, z=z + 0.006, m=mat('sambal', 0.6), seg=8, rings=4)


def noodles(z, key='mie', n=7):
    for i in range(n):
        a = i * 2.4
        torus(0.03 + 0.005 * (i % 3), 0.007, z + 0.012 + 0.006 * (i % 3), x=0.03 * math.cos(a) - 0.01, y=0.03 * math.sin(a), m=mat(key, 0.8), maj=8, mnr=3,
              rot=(0.3 * math.sin(a), 0.3 * math.cos(a), a))


# ---------- prop definitions: id -> (category, builder, notes, engine refs) ----------
def p_kompor():
    cube(0.46, 0.38, 0.085, m=mat('metal', 0.35, 0.5), bevel=0.012)
    cube(0.40, 0.32, 0.004, z=0.085, m=mat('charcoal', 0.6))
    cyl(0.075, 0.02, 0.088, m=mat('charcoal', 0.5, 0.4), v=14)
    cyl(0.045, 0.012, 0.108, m=mat('metal', 0.4, 0.6), v=12)
    for k in range(4):  # pan support arms
        a = k * math.pi / 2 + math.pi / 4
        cube(0.09, 0.016, 0.03, x=0.1 * math.cos(a), y=0.1 * math.sin(a), z=0.088, m=mat('charcoal', 0.5, 0.4), rot=(0, 0, a))
    cyl(0.026, 0.03, 0.03, x=0.14, y=-0.205, m=mat('gold', 0.5), v=10).rotation_euler = (math.pi / 2, 0, 0)  # knob (front)


def p_api():  # flame ring; visible only when burner state = menyala. Outer tongues lean out so
    # they lick up around a wok's rim and stay readable from the iso camera.
    for k in range(10):
        a = k * math.pi / 5
        # base ring r=0.14, lean 0.95 rad: tips reach r~0.3 > wok rim (0.24) while staying under the
        # wok shell along the way (checked against wajan profile: bottom at burner+0.013, depth 0.1)
        lean, h = 0.95, 0.2  # cone() positions by centre, so offset the centre to keep the base on the ring
        rc, zc = 0.14 + h / 2 * math.sin(lean), h / 2 * math.cos(lean) + 0.026
        o = cone(0.032, 0.0, h, z=zc - h / 2, x=rc * math.cos(a), y=rc * math.sin(a), m=mat('flame', 0.9, 0, True), v=5)
        o.rotation_euler = (-lean * math.sin(a), lean * math.cos(a), 0)
    for k in range(6):
        a = k * math.pi / 3 + 0.3
        cone(0.022, 0.0, 0.08, x=0.05 * math.cos(a), y=0.05 * math.sin(a), m=mat('flameCore', 0.9, 0, True), v=5)


def p_tabung_lpg():  # generic 3 kg LPG cylinder silhouette (no brand marks)
    cyl(0.12, 0.04, 0, m=mat('lpg', 0.55, 0.2), v=14)
    blob(0.16, 1.05, z=0.2, m=mat('lpg', 0.55, 0.2), seg=14, rings=8)
    cyl(0.05, 0.06, 0.35, m=mat('lpg', 0.55, 0.2), v=10)
    cyl(0.03, 0.04, 0.41, m=mat('metal', 0.4, 0.6), v=8)
    cube(0.07, 0.04, 0.03, x=0.04, z=0.43, m=mat('charcoal', 0.5, 0.4))  # regulator


def p_wajan():
    wok_shell()


def p_wajan_isi():  # wok with nasi goreng being cooked
    h = wok_shell()
    blob(0.15, 0.25, z=h * 0.45, m=mat('nasigoreng', 0.9), seg=14, rings=6)
    for i in range(5):
        a = i * 1.3
        blob(0.02, 0.6, x=0.08 * math.cos(a), y=0.08 * math.sin(a), z=h * 0.62, m=mat('egg' if i % 2 else 'scallion', 0.7), seg=6, rings=4)


def p_panci():
    m = mat('metal', 0.35, 0.6)
    cyl(0.15, 0.18, 0, m=m, v=18)
    cyl(0.155, 0.012, 0.18, m=mat('charcoal', 0.4, 0.5), v=18)
    cone(0.16, 0.04, 0.05, 0.19, m=m, v=18)  # lid
    blob(0.025, 0.7, z=0.25, m=mat('charcoal', 0.5), seg=8, rings=4)
    for sx in (1, -1):
        cube(0.05, 0.03, 0.02, x=sx * 0.18, z=0.14, m=mat('charcoal', 0.5))


def p_piring():
    plate()


def p_piring_nasi():  # nasi putih + tempe goreng
    z = plate()
    rice_mound('rice', z)
    for i in range(3):
        cube(0.05, 0.03, 0.014, x=0.07, y=-0.05 + i * 0.035, z=z, m=mat('tempe', 0.9), rot=(0, 0, 0.3), bevel=0.003)
    garnish(z, kerupuk=False)


def p_piring_nasi_goreng():
    z = plate()
    rice_mound('nasigoreng', z, r=0.095)
    fried_egg(z + 0.03, x=0.02, y=-0.01)
    garnish(z)


def p_piring_nasi_telur():  # nasi + telur dadar
    z = plate()
    rice_mound('rice', z, x=-0.04)
    o = cyl(0.05, 0.1, z + 0.005, x=0.06, y=0.0, m=mat('omelette', 0.7), v=10, sx=1.0, sy=0.45)
    o.rotation_euler = (math.pi / 2, 0, 0.4)
    o.location.z = z + 0.022
    garnish(z, kerupuk=True, sambal=True)


def p_piring_mie_goreng():
    z = plate()
    blob(0.08, 0.35, z=z + 0.01, m=mat('mie', 0.85), seg=12, rings=6)
    noodles(z + 0.02)
    fried_egg(z + 0.045, x=0.03, y=0.02)
    garnish(z, kerupuk=False)


def p_mangkok_mie():  # mie kuah in bowl
    bowl(0.11, 0.07, 0.0, mat('white', 0.4), mat('white', 0.4), seg=16, thick=0.008)
    cyl(0.045, 0.012, 0, m=mat('white', 0.4), v=12)
    cyl(0.1, 0.004, 0.055, m=mat('broth', 0.3), v=16)
    noodles(0.05, n=6)
    for i in range(4):
        cyl(0.008, 0.006, 0.065, x=-0.05 + i * 0.025, y=-0.04, m=mat('scallion'), v=6)
    fried_egg(0.06, x=0.03, y=0.035)


def p_gelas_kopi():
    cyl(0.07, 0.008, 0, m=mat('white', 0.4), v=14)  # lepek
    cyl(0.045, 0.1, 0.008, m=mat('white', 0.35), v=14)
    cyl(0.041, 0.004, 0.1, m=mat('coffee', 0.2), v=14)
    torus(0.025, 0.007, 0.06, x=0.055, m=mat('white', 0.35), rot=(math.pi / 2, 0, 0), maj=10, mnr=4)


def p_piring_kotor():  # used plate after eating: smears + spoon
    z = plate()
    for i, (x, y, r) in enumerate([(-0.03, 0.02, 0.035), (0.04, -0.03, 0.025), (0.01, 0.06, 0.02)]):
        cyl(r, 0.003, z - 0.004, x=x, y=y, m=mat('stain', 0.9), v=8, sx=1.3)
    p_sendok(dz=z, dx=0.02)


def p_sendok(dz=0.0, dx=0.0):
    cube(0.012, 0.14, 0.006, x=dx, y=0.03, z=dz, m=mat('metal', 0.3, 0.7))
    blob(0.02, 0.25, x=dx, y=-0.05, z=dz + 0.004, m=mat('metal', 0.3, 0.7), seg=8, rings=4, sxy=(1, 1.4))


def p_sutil():  # spatula: wood handle + metal blade; origin at grip
    cube(0.02, 0.02, 0.2, z=-0.1, m=mat('woodDeep'))
    cube(0.07, 0.006, 0.08, z=-0.18, m=mat('metal', 0.3, 0.7))


def p_nampan():
    cube(0.42, 0.3, 0.012, m=mat('wood', 0.6), bevel=0.006)
    for sx, sy, w, d in ((0, 0.145, 0.42, 0.012), (0, -0.145, 0.42, 0.012), (0.205, 0, 0.012, 0.3), (-0.205, 0, 0.012, 0.3)):
        cube(w, d, 0.025, x=sx, y=sy, m=mat('woodDeep', 0.6))


def p_meja():  # warung table, 1.2 x 0.6 m, top at 0.75 m; soft-blue oilcloth top
    cube(1.2, 0.6, 0.035, z=0.715, m=mat('wood'), bevel=0.01)
    cube(1.16, 0.56, 0.004, z=0.75, m=mat('blue', 0.5))
    for sx in (1, -1):
        for sy in (1, -1):
            cube(0.05, 0.05, 0.715, x=sx * 0.55, y=sy * 0.25, m=mat('woodDeep'))
    cube(1.1, 0.03, 0.06, z=0.64, y=0.25, m=mat('woodDeep'))
    cube(1.1, 0.03, 0.06, z=0.64, y=-0.25, m=mat('woodDeep'))


def p_kursi_plastik():  # round plastic stool (dingklik), seat top 0.42 m
    cyl(0.16, 0.03, 0.39, m=mat('blue', 0.6), v=16)
    torus(0.16, 0.012, 0.4, m=mat('blue', 0.6), maj=16, mnr=4)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        o = cone(0.028, 0.022, 0.4, x=0.11 * math.cos(a), y=0.11 * math.sin(a), m=mat('blue', 0.6), v=6)
        o.rotation_euler = (-0.12 * math.sin(a), 0.12 * math.cos(a), 0)


def p_meja_masak():  # cooking counter for the kompor, top 0.72 m
    cube(1.2, 0.6, 0.04, z=0.68, m=mat('woodDeep'), bevel=0.01)
    cube(1.16, 0.56, 0.004, z=0.72, m=mat('metal', 0.35, 0.5))
    cube(1.14, 0.54, 0.03, z=0.12, m=mat('wood'))
    for sx in (1, -1):
        for sy in (1, -1):
            cube(0.05, 0.05, 0.68, x=sx * 0.56, y=sy * 0.26, m=mat('charcoal', 0.6))


def p_bak_cuci():  # wash stand + basin with water, top ~0.78 m
    cube(0.6, 0.45, 0.62, m=mat('wood'), bevel=0.012)
    bowl(0.24, 0.13, 0.62, mat('metal', 0.35, 0.6), mat('metal', 0.35, 0.6), thick=0.01)
    cyl(0.2, 0.004, 0.71, m=mat('water', 0.15), v=18)


def p_uap():  # steam puffs, animated by runtime (rise + fade/scale)
    for i, (x, y, z, r) in enumerate([(0, 0, 0.05, 0.05), (0.03, 0.01, 0.13, 0.04), (-0.02, -0.01, 0.2, 0.032)]):
        blob(r, 1.0, x=x, y=y, z=z, m=mat('steam', 0.9, 0, True), seg=8, rings=5)


PROPS = [
    ('kompor', 'kitchen.station', p_kompor, 'single gas burner; wok sits at y=0.12', ['station.burner']),
    ('api_kompor', 'kitchen.fx', p_api, 'flame ring; show only when burner is lit; runtime flickers scale', ['station.burner.state=menyala']),
    ('tabung_lpg', 'kitchen.fuel', p_tabung_lpg, 'generic 3 kg LPG cylinder, no brand marks', ['station.fuel']),
    ('wajan', 'kitchen.cookware', p_wajan, 'wok, handle toward +X', ['equipment.wok']),
    ('wajan_isi', 'kitchen.cookware', p_wajan_isi, 'wok with nasi goreng being stir-fried (food state: dimasak)', ['equipment.wok', 'food.goreng.state=cooking']),
    ('panci', 'kitchen.cookware', p_panci, 'stock pot with lid', ['equipment.pot']),
    ('sutil', 'kitchen.tool', p_sutil, 'spatula; origin at grip for hand attachment', ['equipment.spatula']),
    ('meja_masak', 'kitchen.furniture', p_meja_masak, 'cooking counter, top at 0.72 m', ['station.counter']),
    ('bak_cuci', 'kitchen.furniture', p_bak_cuci, 'wash stand with basin and water', ['station.wash']),
    ('uap', 'kitchen.fx', p_uap, 'steam puffs above cooking food; runtime rises/scales', ['food.state=cooking']),
    ('piring', 'dining.tableware', p_piring, 'clean empty plate (stack unit)', ['inventory.plate.clean']),
    ('piring_kotor', 'dining.tableware', p_piring_kotor, 'used plate after eating', ['inventory.plate.dirty']),
    ('piring_nasi', 'dining.food', p_piring_nasi, 'nasi putih + tempe', ['menu.nasi']),
    ('piring_nasi_goreng', 'dining.food', p_piring_nasi_goreng, 'nasi goreng + telur ceplok + kerupuk', ['menu.goreng']),
    ('piring_nasi_telur', 'dining.food', p_piring_nasi_telur, 'nasi + telur dadar', ['menu.telur']),
    ('piring_mie_goreng', 'dining.food', p_piring_mie_goreng, 'mie goreng + telur', ['menu.miegoreng']),
    ('mangkok_mie', 'dining.food', p_mangkok_mie, 'mie kuah in bowl', ['menu.mie']),
    ('gelas_kopi', 'dining.food', p_gelas_kopi, 'kopi in glass on saucer', ['menu.kopi']),
    ('sendok', 'dining.tool', p_sendok, 'spoon; origin near grip for hand attachment', ['equipment.cutlery']),
    ('nampan', 'dining.tool', p_nampan, 'serving tray carried by waiter', ['equipment.tray']),
    ('meja', 'dining.furniture', p_meja, 'warung table 1.2x0.6, top 0.75 m', ['seat.table']),
    ('kursi_plastik', 'dining.furniture', p_kursi_plastik, 'plastic stool, seat 0.42 m (matches sit clip hip height)', ['seat.stool']),
]


def canonicalize(path):
    """Blender 5.3 exports carry run-to-run noise: denormal/-0.0 and ~1e-11 float jitter in
    modifier-generated normals, plus a varying triangle order. Snap float accessors to a 2^-20
    (~1e-6 m) grid, recompute min/max, and sort triangles so exports are byte-reproducible."""
    import struct
    from array import array
    raw = bytearray(open(path, 'rb').read())
    jl = struct.unpack_from('<I', raw, 12)[0]
    js = json.loads(raw[20:20 + jl])
    b0 = 20 + jl + 8
    bl = struct.unpack_from('<I', raw, 20 + jl)[0]
    nc = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    q = float(1 << 20)
    for a in js['accessors']:
        if a['componentType'] != 5126:
            continue
        bv = js['bufferViews'][a['bufferView']]
        assert 'byteStride' not in bv, 'interleaved data not expected'
        o = b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
        k = nc[a['type']]
        n = a['count'] * k
        f = array('f', bytes(raw[o:o + 4 * n]))
        for i, v in enumerate(f):
            f[i] = (round(v * q) / q) or 0.0
        raw[o:o + 4 * n] = f.tobytes()
        if 'min' in a:
            a['min'] = [min(f[i::k]) for i in range(k)]
            a['max'] = [max(f[i::k]) for i in range(k)]
    # triangle order in index buffers also varies run-to-run: rotate each triangle so its
    # smallest index is first (winding preserved) and sort -> canonical, same geometry.
    for mesh in js['meshes']:
        for prim in mesh['primitives']:
            if 'indices' not in prim:
                continue
            a = js['accessors'][prim['indices']]
            bv = js['bufferViews'][a['bufferView']]
            code = {5121: 'B', 5123: 'H', 5125: 'I'}[a['componentType']]
            o = b0 + bv.get('byteOffset', 0) + a.get('byteOffset', 0)
            ix = array(code, bytes(raw[o:o + a['count'] * array(code).itemsize]))
            tris = []
            for t in range(0, len(ix), 3):
                tri = list(ix[t:t + 3])
                k = tri.index(min(tri))
                tris.append(tuple(tri[k:] + tri[:k]))
            tris.sort()
            raw[o:o + len(ix) * ix.itemsize] = array(code, [v for t in tris for v in t]).tobytes()
    jb = json.dumps(js, separators=(',', ':')).encode()
    jb += b' ' * (-len(jb) % 4)
    binc = bytes(raw[b0:b0 + bl])
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(jb) + 8 + len(binc)) + struct.pack('<II', len(jb), 0x4E4F534A) + jb + struct.pack('<II', len(binc), 0x004E4942) + binc
    open(path, 'wb').write(out)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def build(pid, fn):
    reset()
    fn()
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs:  # apply object transforms + modifiers, then join into one mesh
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = o.data.name = pid
    for p in o.data.polygons:
        p.use_smooth = False
    o.data.calc_loop_triangles()
    tris = len(o.data.loop_triangles)
    vs = [v.co for v in o.data.vertices]
    mn = [min(v[i] for v in vs) for i in range(3)]
    mx = [max(v[i] for v in vs) for i in range(3)]
    path = os.path.join(OUT, pid + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_animations=False, export_extras=False, export_texcoords=False)
    canonicalize(path)
    data = open(path, 'rb').read()
    # Blender Z-up -> glTF Y-up: (x, y, z) -> (x, z, -y)
    bb = {'min': [round(mn[0], 4), round(mn[2], 4), round(-mx[1], 4)], 'max': [round(mx[0], 4), round(mx[2], 4), round(-mn[1], 4)]}
    mats = sorted({(s.material.name.replace('_emit', ''), s.material.name.endswith('_emit')) for s in o.material_slots})
    return {'file': pid + '.glb', 'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest(), 'triangles': tris,
            'bbox': bb, 'dims': [round(bb['max'][i] - bb['min'][i], 4) for i in range(3)],
            'materials': [{'name': n, 'srgb': PAL[n], 'emissive': e} for n, e in mats]}


def main():
    os.makedirs(OUT, exist_ok=True)
    items = []
    for pid, cat, fn, note, refs in PROPS:
        r = build(pid, fn)
        r.update({'id': pid, 'category': cat, 'note': note, 'engineRefs': refs, 'pivot': ('grip at origin (hand attachment point)' if pid in ('sutil', 'sendok') else 'base centre at origin (minY=0)') + ', +Y up, front +Z, 1 unit = 1 m',
                  'uv': 'none exported (untextured flat material colour)', 'lod': [{'level': 0, 'triangles': r['triangles']}],
                  'collision': {'type': 'box', 'size': r['dims']}, 'license': 'original, authored by tools/make_props_blender.py in Blender, CC0'})
        items.append(r)
        print('PROP', pid, r['triangles'], 'tris', r['dims'])
    man = {'version': 31, 'generator': 'tools/make_props_blender.py', 'blender': bpy.app.version_string, 'units': 'meters', 'up': '+Y', 'forward': '+Z',
           'license': 'original, authored in-repo with Blender primitives, CC0', 'status': 'stylized low-poly authored props; NOT final production art',
           'heroScale': 'cookware/tableware ~1.2-1.4x real size for readability at default camera', 'palette': PAL, 'props': items}
    with open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(json.dumps(man, indent=2) + '\n')
    print('PASS: %d props -> %s' % (len(items), OUT))


main()
