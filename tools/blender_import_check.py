"""V31 cross-tool rig proof: import every assets/characters/*.glb with Blender's own glTF importer,
verify armature/bones/skin weights/actions, pose each rig mid-walk and render a Workbench lineup.

Run: blender --background --factory-startup --python tools/blender_import_check.py
Out: reports/sprints/V31/blender-import.json, reports/sprints/V31/captures/blender-import-walk.png
Exit code 1 if any check fails.
"""
import bpy, json, math, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
CH = os.path.join(ROOT, 'assets', 'characters')
OUTD = os.path.join(ROOT, 'reports', 'sprints', 'V31')
CLIPS = ['idle', 'walk', 'sit', 'sit_eat', 'cook_stir', 'carry_tray', 'pay', 'wash']

bpy.ops.wm.read_factory_settings(use_empty=True)
man = json.load(open(os.path.join(CH, 'manifest.json'), encoding='utf-8'))
report, ok_all = [], True
n = len(man['identities'])
for i, ident in enumerate(man['identities']):
    before = set(bpy.data.objects)
    acts_before = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(CH, ident['file']))
    new = [o for o in bpy.data.objects if o not in before]
    arm = next((o for o in new if o.type == 'ARMATURE'), None)
    # the importer may also create bone-display shapes (small icospheres); take the skinned body mesh
    meshes = [o for o in new if o.type == 'MESH' and any(m.type == 'ARMATURE' for m in o.modifiers)]
    mesh = max(meshes, key=lambda o: len(o.data.polygons)) if meshes else None
    acts = sorted(a.name for a in bpy.data.actions if a not in acts_before)
    r = {'id': ident['id'], 'armature': bool(arm), 'mesh': bool(mesh)}
    if arm and mesh:
        r['bones'] = len(arm.data.bones)
        r['vertexGroups'] = len(mesh.vertex_groups)
        r['armatureModifier'] = any(m.type == 'ARMATURE' and m.object == arm for m in mesh.modifiers)
        sums = [sum(g.weight for g in v.groups) for v in mesh.data.vertices]
        r['weightSumRange'] = [round(min(sums), 5), round(max(sums), 5)]
        r['actions'] = acts
        r['clipsFound'] = [c for c in CLIPS if any(a == c or a.startswith(c + '_') or a.startswith(c + '.') for a in acts)]
        r['meshTriangles'] = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
        pass_ = (r['bones'] >= 16 and r['armatureModifier'] and abs(r['weightSumRange'][0] - 1) < 1e-3 and abs(r['weightSumRange'][1] - 1) < 1e-3
                 and len(r['clipsFound']) == len(CLIPS))
        # pose mid-walk for the render and place in a row facing the camera
        walk = next((a for a in bpy.data.actions if a in set(bpy.data.actions) - acts_before and a.name.startswith('walk')), None)
        if walk:
            arm.animation_data_create()
            arm.animation_data.action = walk
            try:  # Blender 4.4+ slotted actions
                if walk.slots:
                    arm.animation_data.action_slot = walk.slots[0]
            except AttributeError:
                pass
        root = arm
        while root.parent:
            root = root.parent
        root.location.x = (i - (n - 1) / 2) * 0.9
    else:
        pass_ = False
    r['pass'] = pass_
    ok_all &= pass_
    report.append(r)
    print(('PASS ' if pass_ else 'FAIL ') + json.dumps(r))

# Workbench render at walk mid-stride (frame = 0.25 s)
sc = bpy.context.scene
sc.render.fps = 24
sc.frame_set(6)
sc.render.engine = 'BLENDER_WORKBENCH'
sc.display.shading.light = 'STUDIO'
sc.display.shading.color_type = 'MATERIAL'
sc.display.shading.show_shadows = True
sc.render.resolution_x, sc.render.resolution_y = 1600, 520
sc.render.film_transparent = False
sc.world = bpy.data.worlds.new('w') if not sc.world else sc.world
sc.world.color = (0.85, 0.81, 0.74)
cam_data = bpy.data.cameras.new('cam')
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 11.5
cam = bpy.data.objects.new('cam', cam_data)
sc.collection.objects.link(cam)
# Blender Z-up after import; orthographic view from the front-right, 20 deg down
cam.location = (0, -20 * math.cos(math.radians(20)), 0.85 + 20 * math.sin(math.radians(20)))
cam.rotation_euler = (math.radians(70), 0, 0)
sc.camera = cam
sc.render.filepath = os.path.join(OUTD, 'captures', 'blender-import-walk.png')
render_ok = True
try:
    bpy.ops.render.render(write_still=True)
except Exception as e:  # record, do not hide
    render_ok = False
    print('RENDER FAIL', e)
out = {'blender': bpy.app.version_string, 'importer': 'io_import_scene_gltf2 (bundled)', 'characters': report,
       'render': {'ok': render_ok, 'file': 'reports/sprints/V31/captures/blender-import-walk.png', 'engine': 'BLENDER_WORKBENCH', 'frame': 6, 'fps': 24},
       'pass': ok_all}
json.dump(out, open(os.path.join(OUTD, 'blender-import.json'), 'w', encoding='utf-8'), indent=2)
print('RESULT', 'PASS' if ok_all and render_ok else 'FAIL')
sys.exit(0 if ok_all and render_ok else 1)
