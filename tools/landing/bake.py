# Bakes the landing room's lighting into textures and exports it for the site.
# Usage: python bake.py '{"resA":4096,"sppA":40,"resB":2048,"sppB":48,"out":"export"}'
# Writes export/room.glb (desk set + the computer's baked copy + room pieces + window view) and export/room.json.
import bpy, bmesh, math, json, sys, os
from mathutils import Vector, Matrix
B = json.loads(sys.argv[-1]); HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, B.get('out', 'export')); os.makedirs(OUT, exist_ok=True)
sys.argv = [sys.argv[0], json.dumps({'mode': 'room', 'norender': True, 'spp': 32, 'size': [1440, 900]})]
exec(open(os.path.join(HERE, 'scene.py')).read())
sc = bpy.context.scene; vl = bpy.context.view_layer
def base(o): return o.name.split('.')[0]
def mats(o): return [m.name.split('.')[0] for m in o.data.materials if m] if hasattr(o.data, 'materials') else []

SHELL = {'wall_back': 'wall_back', 'wall_left': 'wall_left', 'floor': 'floor', 'frame': 'window', 'sill': 'window', 'snow_sill': 'window',
         'shelf': 'shelf', 'bracket': 'shelf', 'cd': 'shelf', 'plant_pot': 'shelf', 'leaf': 'shelf', 'bed': 'bed'}
FX = {'power_led', 'mon_led', 'spk_led', 'bulb'}
# where the interactive things are, in metres (converted to the site's space further down)
marks = {'power': Vector(bpy.data.objects['power_led'].location), 'monled': Vector(bpy.data.objects['mon_led'].location),
         'spkled': Vector(next(o for o in bpy.data.objects if base(o) == 'spk_led').location), 'bulb': Vector(bpy.data.objects['bulb'].matrix_world.translation),
         'sticky': Vector(bpy.data.objects['sticky'].location), 'cd': Vector(bpy.data.objects['cdr'].location),
         'lampHead': Vector(bpy.data.objects['lampL'].location), 'cam': Vector(cam.location), 'camTarget': Vector(A.get('target', (.02, 0, .98)))}

# ── 1. turn everything into plain meshes and sort it into groups ─────────
def realize(o):
    """Curves and modifier stacks become plain meshes, parents dropped, transforms kept."""
    vl.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    if o.type == 'CURVE': bpy.ops.object.convert(target='MESH')
    else:
        for m in list(o.modifiers):
            try: bpy.ops.object.modifier_apply(modifier=m.name)
            except Exception as e: print('mod fail', o.name, m.name, e); o.modifiers.remove(m)
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
    return bpy.context.active_object
SMALL = {'kb_base', 'key', 'mouse', 'pad', 'speaker', 'woofer', 'tweeter', 'sticky', 'cdr'}
groupA, groupC, shell, fx, crt = [], [], {}, [], []
night = None
for o in list(bpy.data.objects):
    if o.type not in ('MESH', 'CURVE') or o.hide_render: continue
    b = base(o); ms = mats(o)
    if b == 'flake' or 'glass' in ms: bpy.data.objects.remove(o); continue
    if 'night' in ms: night = o; continue
    if b in FX: fx.append(o); continue
    o = realize(o)
    if o in pc or any(o.name == p.name for p in pc): crt.append(o); continue
    if b in SHELL: shell.setdefault(SHELL[b], []).append(o); continue
    if 'poster' in ms: shell.setdefault('poster', []).append(o); continue
    if b in SMALL: groupC.append(o); continue
    groupA.append(o)
crt = [o for o in pc if o.type == 'MESH' and not o.hide_render and 'Screen' not in o.name]
for o in crt:
    if o.parent: mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
print('groups: desk', len(groupA), 'crt', len(crt), 'shell', {k: len(v) for k, v in shell.items()}, 'fx', len(fx))

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    vl.objects.active = objs[0]; bpy.ops.object.join(); o = bpy.context.active_object; o.name = name; return o
desk = join(groupA, 'desk'); small = join(groupC, 'desk_small')
pieces = {k: join(v, k) for k, v in shell.items()}
for o in [desk, small] + crt + list(pieces.values()):   # apply scale/rotation so the unwrap is in true proportions
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); vl.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# ── 2. one shared UV layout per atlas ───────────────────────────────────
def unwrap(objs):
    for o in objs:
        uv = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = uv
        if o.data.uv_layers[0].name != 'bake': o.data.uv_layers[0].active_render = True   # textures keep reading their own UVs
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    vl.objects.active = objs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.003, area_weight=0, scale_to_bounds=False)
    bpy.ops.uv.pack_islands(margin=.002, rotate=True)
    bpy.ops.object.mode_set(mode='OBJECT')
A_objs = [desk]; C_objs = [small] + crt; B_objs = list(pieces.values())
unwrap(A_objs); unwrap(B_objs); unwrap(C_objs)

# ── 3. bake diffuse light (direct + bounce + colour) ────────────────────
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
sc.render.bake.use_pass_direct = sc.render.bake.use_pass_indirect = sc.render.bake.use_pass_color = True
sc.render.bake.margin = 8; sc.render.bake.target = 'IMAGE_TEXTURES'
def bake(objs, name, res, spp):
    img = bpy.data.images.new(name, res, res, float_buffer=True)
    for o in objs:
        for m in o.data.materials:
            if not m: continue
            nt = m.node_tree; n = nt.nodes.get('__bake') or nt.nodes.new('ShaderNodeTexImage'); n.name = '__bake'; n.image = img
            uvn = nt.nodes.get('__bakeuv') or nt.nodes.new('ShaderNodeUVMap'); uvn.name = '__bakeuv'; uvn.uv_map = 'bake'; nt.links.new(uvn.outputs['UV'], n.inputs['Vector'])
            nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    vl.objects.active = objs[0]; sc.cycles.samples = spp
    print('baking', name, res, spp, flush=True)
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, use_clear=True, margin=8)
    raw = os.path.join(OUT, name + '_raw.exr'); img.filepath_raw = raw; img.file_format = 'OPEN_EXR'; img.save()
    return img, raw
# hide the bulb/LED spheres from the bake rays' view of the camera but keep them lighting
imgA, rawA = bake(A_objs, 'bakeA', B.get('resA', 4096), B.get('sppA', 40))
imgB, rawB = bake(B_objs, 'bakeB', B.get('resB', 2048), B.get('sppB', 48))
imgC, rawC = bake(C_objs, 'bakeC', B.get('resC', 2048), B.get('sppC', 48))

# ── 4. denoise and tone-map exactly like the stills (AgX), then save as 8-bit ─
def finish(raw, dst, res):
    sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
    im = nt.nodes.new('CompositorNodeImage'); im.image = bpy.data.images.load(raw)
    dn = nt.nodes.new('CompositorNodeDenoise'); dn.use_hdr = True; dn.prefilter = 'ACCURATE'
    co = nt.nodes.new('CompositorNodeComposite'); nt.links.new(im.outputs['Image'], dn.inputs['Image']); nt.links.new(dn.outputs['Image'], co.inputs['Image'])
    sc.render.resolution_x = sc.render.resolution_y = res; sc.render.resolution_percentage = 100
    for c in sc.collection.children: c.hide_render = True
    for o in sc.collection.objects: o.hide_render = True
    sc.cycles.samples = 1; sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92; sc.render.image_settings.color_mode = 'RGB'
    sc.render.filepath = dst; bpy.ops.render.render(write_still=True)
finish(rawA, os.path.join(OUT, 'room_desk.jpg'), imgA.size[0])
finish(rawB, os.path.join(OUT, 'room_shell.jpg'), imgB.size[0])
finish(rawC, os.path.join(OUT, 'room_small.jpg'), imgC.size[0])
for o in sc.collection.objects: o.hide_render = False

# ── 5. into the site's space: the computer's own origin, glTF axes ──────
INV = root.matrix_world.inverted()
def to_site(v):   # metres in this scene -> glTF coordinates of crt_monitor.glb -> (the site adds rotation.y=-90deg, y-3.5)
    p = INV @ v; return [round(p.x, 4), round(p.z, 4), round(-p.y, 4)]
for o in A_objs + B_objs + C_objs + fx + ([night] if night else []):
    o.parent = None; o.matrix_world = INV @ o.matrix_world
# baked objects: a plain material with the atlas, only the bake UVs kept
def plain(objs, img_path, mname):
    m = bpy.data.materials.new(mname); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img_path); m.node_tree.links.new(t.outputs['Color'], b.inputs['Base Color'])
    for o in objs:
        for i in range(len(o.data.uv_layers) - 1, -1, -1):
            if o.data.uv_layers[i].name != 'bake': o.data.uv_layers.remove(o.data.uv_layers[i])
        o.data.uv_layers['bake'].active = True; o.data.uv_layers['bake'].active_render = True
        o.data.materials.clear(); o.data.materials.append(m)
plain(A_objs, os.path.join(OUT, 'room_desk.jpg'), 'baked_desk'); plain(B_objs, os.path.join(OUT, 'room_shell.jpg'), 'baked_shell'); plain(C_objs, os.path.join(OUT, 'room_small.jpg'), 'baked_small')
for o in crt: o.name = 'crtbake_' + o.name
bpy.ops.object.select_all(action='DESELECT')
for o in A_objs + B_objs + C_objs + fx + ([night] if night else []): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'room.glb'), use_selection=True, export_format='GLB', export_image_format='JPEG', export_jpeg_quality=90,
                          export_apply=True, export_texcoords=True, export_normals=False, export_materials='EXPORT', export_yup=True)
json.dump({k: to_site(v) for k, v in marks.items()} | {'pieces': list(pieces.keys())}, open(os.path.join(OUT, 'room.json'), 'w'), indent=1)
print('EXPORTED', os.path.getsize(os.path.join(OUT, 'room.glb')))
