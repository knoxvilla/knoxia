# KnoxiaOS landing — the computer on a desk, as a real 3D set. Two moods share one set:
#   room: a dark Stockholm bedroom at 3 AM, snow outside   void: the same desk floating in the stars
# Usage: python scene.py '{"mode":"room","out":"out/room.png","spp":128,"size":[1440,900]}'
import bpy, bmesh, math, json, sys, os, random
from mathutils import Vector, Matrix, Euler
A = json.loads(sys.argv[-1]); MODE = A.get('mode', 'room'); HERE = os.path.dirname(os.path.abspath(__file__))
def T(n): return os.path.join(HERE, 'tex', n)
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

def lin(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def hx(h, a=1):
    h = h.lstrip('#'); h = ''.join(c * 2 for c in h) if len(h) == 3 else h; return (lin(int(h[0:2], 16) / 255), lin(int(h[2:4], 16) / 255), lin(int(h[4:6], 16) / 255), a)
PB = {'base': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'coat': 'Coat Weight', 'coatRough': 'Coat Roughness', 'trans': 'Transmission Weight', 'ior': 'IOR', 'sss': 'Subsurface Weight',
      'sheen': 'Sheen Weight', 'emit': 'Emission Color', 'emitS': 'Emission Strength', 'alpha': 'Alpha', 'film': 'Thin Film Thickness', 'spec': 'Specular IOR Level'}
def mat(name, tex=None, alpha_tex=False, bump=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    for k, v in kw.items(): b.inputs[PB[k]].default_value = v
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(T(tex)); t.interpolation = 'Cubic'
        nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if alpha_tex: nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump[0]; n.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump[1]; bp.inputs['Distance'].default_value = .002
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def wood(name, dark='#2a170d', light='#5b3520', scale=6, plank=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 14, 1)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    wv = nt.nodes.new('ShaderNodeTexWave'); wv.wave_type = 'BANDS'; wv.inputs['Scale'].default_value = scale; wv.inputs['Distortion'].default_value = 7; wv.inputs['Detail'].default_value = 3; wv.inputs['Detail Scale'].default_value = 2
    nt.links.new(mp.outputs['Vector'], wv.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].color = hx(dark); rp.color_ramp.elements[1].color = hx(light)
    src = wv.outputs['Fac']
    if plank:
        br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.6; br.inputs['Mortar Size'].default_value = .004; br.offset = .5
        br.inputs['Color1'].default_value = (1, 1, 1, 1); br.inputs['Color2'].default_value = (.78, .78, .78, 1); br.inputs['Mortar'].default_value = (.15, .15, .15, 1)
        mp2 = nt.nodes.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (1, 5.5, 1); nt.links.new(tc.outputs['Object'], mp2.inputs['Vector']); nt.links.new(mp2.outputs['Vector'], br.inputs['Vector'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
        nt.links.new(src, rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], mx.inputs[6]); nt.links.new(br.outputs['Color'], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    else:
        nt.links.new(src, rp.inputs['Fac']); nt.links.new(rp.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .42; b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .25
    return m
def act(): return bpy.context.active_object
def bevel(o, w=.004, seg=3):
    m = o.modifiers.new('bev', 'BEVEL'); m.width = w; m.segments = seg; m.limit_method = 'ANGLE'
    for p in o.data.polygons: p.use_smooth = True
    try: o.data.shade_smooth_by_angle(angle=math.radians(35))
    except Exception: pass
    return o
def box(name, size, loc, m, rot=(0, 0, 0), bv=.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = act(); o.name = name; o.scale = size
    bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m)
    if bv: bevel(o, bv)
    return o
def cyl(name, r, d, loc, m, rot=(0, 0, 0), v=48, r2=None):
    if r2 is None: bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=d, location=loc, rotation=rot, vertices=v)
    else: bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=d, location=loc, rotation=rot, vertices=v)
    o = act(); o.name = name; o.data.materials.append(m); bevel(o, min(.003, r * .2)); return o
def sph(name, r, loc, m, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=48, ring_count=24); o = act(); o.name = name; o.scale = scale; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    return o
def tube(name, pts, r, m, res=24):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = r; cd.bevel_resolution = 4; cd.resolution_u = res
    sp = cd.splines.new('BEZIER'); sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts): bp = sp.bezier_points[i]; bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new(name, cd); sc.collection.objects.link(o); o.data.materials.append(m); return o

# ── materials ────────────────────────────────────────────────────────────
beige = mat('beige', base=hx('#d9cfb8'), rough=.5, bump=(900, .08))
beige2 = mat('beige2', base=hx('#c9bea4'), rough=.45)
grey = mat('keygrey', base=hx('#8e8a80'), rough=.5)
black = mat('blackmetal', base=hx('#121214'), rough=.32, metal=.6)
rubber = mat('rubber', base=hx('#0c0c0d'), rough=.8)
fabric = mat('fabric', base=hx('#121318'), rough=.95, sheen=.6, bump=(400, .3))
chrome = mat('chrome', base=hx('#d8dade'), metal=1, rough=.12)
ceramic = mat('mug', base=hx('#e9e2d6'), rough=.18, coat=.6)
deskwood = wood('desk', '#2a170d', '#4a2b19', 16)

# ── the computer (the site's own model, scaled to metres, facing the camera) ─
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath='/home/claude/work/crt_monitor.glb')
pc = [o for o in bpy.data.objects if o not in before]
root = bpy.data.objects.new('pc', None); sc.collection.objects.link(root)
for o in pc:
    if o.parent is None: o.parent = root
DESK_Z = .74
root.scale = (.065, .065, .065); root.rotation_euler = (0, 0, -math.pi / 2); root.location = (0, .07, DESK_Z + .035 + .065)
bpy.context.view_layer.update()
screen = next(o for o in pc if 'Screen' in o.name and o.type == 'MESH')
sm = screen.data.materials[0] if screen.data.materials else None
scr = mat('crtglass', base=hx('#05070a'), rough=.08, coat=1, coatRough=.02, emit=hx('#16244a'), emitS=.12)
screen.data.materials.clear(); screen.data.materials.append(scr)
for o in pc:   # warm the plastic a little and give it a soft sheen
    if o.type == 'MESH':
        for m in o.data.materials:
            if m and m.use_nodes and m is not scr:
                b = m.node_tree.nodes.get('Principled BSDF')
                if b: b.inputs['Roughness'].default_value = .48; b.inputs['Coat Weight'].default_value = .15
def wbox(o):
    xs, ys, zs = [], [], []
    for vv in o.data.vertices: v = o.matrix_world @ vv.co; xs.append(v.x); ys.append(v.y); zs.append(v.z)
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)
tower = next(o for o in pc if o.name.startswith('Cube') and o.type == 'MESH')
tb = wbox(tower); sb = wbox(screen)
print('TOWER', [round(v, 3) for v in tb]); print('SCREEN', [round(v, 3) for v in sb])
# the tower's power button glows: this is how you get in
pwr = sph('power_led', .0045, (tb[1] - .06, tb[2] - .002, tb[4] + .03), mat('pwr', base=hx('#3dff7a'), emit=hx('#3dff7a'), emitS=40))
monled = sph('mon_led', .003, (sb[1] + .045, sb[2] - .01, sb[4] - .028), mat('amber', base=hx('#ffae2a'), emit=hx('#ffae2a'), emitS=30))

# ── desk ─────────────────────────────────────────────────────────────────
box('desktop', (1.5, .74, .035), (0, .02, DESK_Z + .0175), deskwood, bv=.006)
for sx in (-.72, .72): box('side', (.035, .68, DESK_Z), (sx, .03, DESK_Z / 2), deskwood, bv=.004)
box('modesty', (1.4, .02, .42), (0, .36, DESK_Z - .28), deskwood, bv=.003)
box('drawer', (.42, .62, .13), (.48, .03, DESK_Z - .075), deskwood, bv=.004)
cyl('knob', .012, .02, (.48, -.29, DESK_Z - .075), chrome, rot=(math.pi / 2, 0, 0), v=24)
Z0 = DESK_Z + .035
# keyboard
kb = box('kb_base', (.46, .165, .024), (-.02, -.255, Z0 + .012), beige2, rot=(math.radians(4), 0, 0), bv=.006)
cap = .0175; gap = .0195
for r in range(5):
    keys = 15 if r < 4 else 1
    for c in range(keys):
        w = cap if r < 4 else cap * 6.5
        x = -.02 - 7 * gap + c * gap if r < 4 else -.02
        y = -.255 - .055 + r * gap * .95 if False else -.255 + .056 - r * gap * .95
        z = Z0 + .026 + (y + .255) * math.tan(math.radians(4)) * -1
        m = grey if (r == 0 or c in (0, 14)) and r < 4 else beige
        box('key', (w, cap, .009), (x, y, z), m, rot=(math.radians(4), 0, 0), bv=.003)
# mouse + pad + cable
box('pad', (.23, .19, .003), (.36, -.27, Z0 + .0015), mat('pad', base=hx('#1b2442'), rough=.9), bv=.002)
mouse = sph('mouse', .03, (.37, -.27, Z0 + .016), beige, scale=(1, 1.7, .55)); mouse.rotation_euler.z = math.radians(-8)
tube('mcable', [(.372, -.215, Z0 + .012), (.36, -.12, Z0 + .006), (.24, .0, Z0 + .005), (.14, .22, Z0 + .03), (.1, .34, Z0 - .2)], .0022, beige2)
tube('kcable', [(-.02, -.17, Z0 + .012), (-.05, -.08, Z0 + .005), (-.12, .1, Z0 + .005), (-.1, .34, Z0 - .25)], .0024, beige2)
# lamp (left): the warm key light of the whole set
lx, ly = -.6, -.02
cyl('lamp_base', .075, .022, (lx, ly, Z0 + .011), black, v=64)
a1 = Vector((lx, ly, Z0 + .022)); a2 = Vector((lx + .06, ly - .02, Z0 + .34)); hd = Vector((lx + .24, ly - .1, Z0 + .42))
for p, q in ((a1, a2), (a2, hd)):
    d = q - p; bpy.ops.mesh.primitive_cylinder_add(radius=.008, depth=d.length, location=(p + q) / 2, vertices=24); o = act(); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = d.to_track_quat('Z', 'Y'); o.data.materials.append(black)
sph('joint', .014, a2, black)
shade_dir = Vector((.45, -.35, -1)).normalized()
bpy.ops.mesh.primitive_cone_add(radius1=.085, radius2=.03, depth=.12, location=hd + shade_dir * .02, vertices=64, end_fill_type='NOTHING')
shade = act(); shade.rotation_mode = 'QUATERNION'; shade.rotation_quaternion = (-shade_dir).to_track_quat('Z', 'Y'); shade.data.materials.append(black)
sol = shade.modifiers.new('s', 'SOLIDIFY'); sol.thickness = .002
for p in shade.data.polygons: p.use_smooth = True
bulb = sph('bulb', .022, hd + shade_dir * .055, mat('bulb', base=hx('#fff1d6'), emit=hx('#ffd59a'), emitS=60)); bulb.visible_shadow = False
lampL = bpy.data.lights.new('lamp', 'SPOT'); lampL.energy = 85; lampL.color = (1, .78, .52); lampL.spot_size = math.radians(95); lampL.spot_blend = .8; lampL.shadow_soft_size = .02
lo = bpy.data.objects.new('lampL', lampL); sc.collection.objects.link(lo); lo.location = hd + shade_dir * .06; lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = shade_dir.to_track_quat('-Z', 'Y')
# mug with pens
mug = cyl('mug', .042, .095, (-.46, -.08, Z0 + .0475), ceramic, v=64)
bpy.ops.mesh.primitive_cylinder_add(radius=.036, depth=.09, location=(-.46, -.08, Z0 + .052), vertices=64); inner = act()
bo = mug.modifiers.new('hollow', 'BOOLEAN'); bo.object = inner; bo.solver = 'EXACT'; inner.hide_render = True; inner.hide_viewport = True
bpy.ops.mesh.primitive_torus_add(major_radius=.027, minor_radius=.007, location=(-.505, -.08, Z0 + .05), rotation=(math.pi / 2, 0, 0)); h = act(); h.data.materials.append(ceramic)
for i, (dx, dy, c) in enumerate(((-.01, .008, '#1d3fb8'), (.012, -.006, '#c82020'), (.004, .014, '#111111'))):
    cyl('pen', .0045, .15, (-.46 + dx, -.08 + dy, Z0 + .1), mat('pen%d' % i, base=hx(c), rough=.3), rot=(math.radians(8 * (i - 1)), math.radians(6), 0), v=16)
# burned CD on the desk: this opens the info
bpy.ops.mesh.primitive_cylinder_add(radius=.06, depth=.0012, location=(-.4, -.24, Z0 + .0006), vertices=128); cd = act(); cd.name = 'cdr'
cdm = mat('cdr', tex='cdr.png', alpha_tex=True, rough=.12, metal=.85, film=420, coat=.4)
cd.data.materials.append(cdm); cd.rotation_euler.z = .5
me = cd.data; me.uv_layers.new()
for poly in me.polygons:
    for li in poly.loop_indices:
        v = me.vertices[me.loops[li].vertex_index].co; me.uv_layers.active.data[li].uv = (v.x / .12 + .5, v.y / .12 + .5)
# sticky note on the monitor bezel: the credits
bpy.ops.mesh.primitive_plane_add(size=.075, location=(sb[1] - .025, sb[2] - .003, sb[4] + .01), rotation=(math.pi / 2 + math.radians(4), math.radians(5), 0)); st = act(); st.name = 'sticky'
st.data.materials.append(mat('sticky', tex='sticky.png', rough=.85, sss=.1))


# beige PC speakers either side of the monitor
for sx in (-.28, .29):
    box('speaker', (.085, .09, .17), (sx, -.02, Z0 + .085), beige2, bv=.008)
    cyl('woofer', .028, .004, (sx, -.066, Z0 + .07), mat('grille', base=hx('#2a2a2c'), rough=.8), rot=(math.pi / 2, 0, 0), v=40)
    cyl('tweeter', .012, .004, (sx, -.066, Z0 + .135), mat('grille2', base=hx('#2a2a2c'), rough=.6), rot=(math.pi / 2, 0, 0), v=32)
sph('spk_led', .0025, (.29 + .025, -.066, Z0 + .02), mat('spkled', base=hx('#ff3b20'), emit=hx('#ff3b20'), emitS=25))
# headphones lying on the desk
hp = bpy.data.objects.new('hp', None); sc.collection.objects.link(hp); hp.location = (.5, .08, Z0 + .03); hp.rotation_euler = (math.radians(80), 0, math.radians(30))
bpy.ops.mesh.primitive_torus_add(major_radius=.085, minor_radius=.008, location=(0, 0, 0)); band = act(); band.data.materials.append(black); band.parent = hp
bv_ = band.modifiers.new('half', 'BOOLEAN'); bpy.ops.mesh.primitive_cube_add(size=.2, location=(0, -.1, 0)); cut = act(); cut.parent = hp; cut.hide_render = True; cut.hide_viewport = True; bv_.object = cut; bv_.solver = 'EXACT'
for sx in (-.085, .085):
    o = cyl('cup', .04, .03, (sx, 0, 0), fabric, rot=(0, math.pi / 2, 0), v=40); o.parent = hp

# ── chair, pulled out a little ───────────────────────────────────────────
cx, cy, ca = .62, -.42, math.radians(-40)
chair = bpy.data.objects.new('chair', None); sc.collection.objects.link(chair); chair.location = (cx, cy, 0); chair.rotation_euler.z = ca
def attach(o): o.parent = chair; return o
attach(box('seat', (.48, .46, .075), (0, 0, .47), fabric, bv=.025))
attach(box('back', (.44, .06, .5), (0, .27, .82), fabric, rot=(math.radians(-10), 0, 0), bv=.025))
attach(box('backbar', (.05, .04, .3), (0, .25, .5), black, rot=(math.radians(-30), 0, 0), bv=.008))
attach(cyl('post', .022, .36, (0, 0, .25), chrome, v=32))
for i in range(5):
    a = 2 * math.pi * i / 5 + .3; d = Vector((math.cos(a), math.sin(a), 0))
    bpy.ops.mesh.primitive_cylinder_add(radius=.016, depth=.32, location=d * .16 + Vector((0, 0, .075)), vertices=16); o = act(); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (d + Vector((0, 0, -.12))).to_track_quat('Z', 'Y'); o.data.materials.append(black); attach(o)
    attach(sph('caster', .028, d * .32 + Vector((0, 0, .03)), rubber))
for s in (-1, 1): attach(box('arm', (.04, .3, .03), (s * .25, .02, .66), black, bv=.01)); attach(box('armpost', (.025, .025, .18), (s * .25, .06, .56), black, bv=.006))

# ── cables out of the back of the computer ───────────────────────────────
cablem = mat('cable', base=hx('#16161a'), rough=.55)
for i, (x, end) in enumerate(((-.05, (-.3, .55, 0)), (.04, (-.1, .6, 0)), (.1, (.35, .5, 0)))):
    tube('cable%d' % i, [(x, .26, Z0 + .05), (x, .38, Z0 + .02), (x * .8, .42, DESK_Z - .2), end if MODE == 'room' else (end[0], end[1] + .1, -1.6)], .0035, cablem)

# ── surroundings ─────────────────────────────────────────────────────────
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; wt = world.node_tree; bg = wt.nodes['Background']
if MODE == 'room':
    floor = box('floor', (6, 6, .02), (0, 0, -.01), wood('floorwood', '#3b2618', '#6e4a30', 3, True), bv=0)
    wallm = mat('wall', base=hx('#3d4741'), rough=.9, bump=(180, .15))
    box('wall_back', (5, .08, 3), (0, .62, 1.5), wallm, bv=0)
    # left wall with a window
    wl = box('wall_left', (.12, 5, 3), (-1.5, 0, 1.5), wallm, bv=0)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-1.5, -.55, 1.45)); win = act(); win.scale = (.5, 1.0, 1.15)
    bo = wl.modifiers.new('win', 'BOOLEAN'); bo.object = win; bo.solver = 'EXACT'; win.hide_render = True; win.hide_viewport = True
    framem = mat('frame', base=hx('#e8e4da'), rough=.5)
    for (sy, sz, ly, lz) in ((.05, 1.15, -1.05, 1.45), (.05, 1.15, -.05, 1.45), (1.0, .05, -.55, .875), (1.0, .05, -.55, 2.025), (1.0, .035, -.55, 1.45), (.035, 1.15, -.55, 1.45)):
        box('frame', (.1, sy, sz), (-1.47, ly, lz), framem, bv=.006)
    box('sill', (.24, 1.12, .04), (-1.38, -.55, .86), framem, bv=.008)
    box('snow_sill', (.1, 1.0, .02), (-1.53, -.55, .893), mat('snow', base=hx('#eef3ff'), rough=.6, sss=.4), bv=.008)
    glass = box('glass', (.01, 1.0, 1.1), (-1.5, -.55, 1.45), mat('glass', base=(1, 1, 1, 1), trans=1, rough=.02, ior=1.45), bv=0); glass.visible_shadow = False
    bpy.ops.mesh.primitive_plane_add(size=1, location=(-5.5, -.4, 1.6), rotation=(math.pi / 2, 0, math.pi / 2)); out = act(); out.scale = (8, 4, 1)
    om = mat('night', tex='night.png', emit=(1, 1, 1, 1), emitS=1.2, rough=1); om.node_tree.links.new(om.node_tree.nodes['Image Texture'].outputs['Color'], om.node_tree.nodes['Principled BSDF'].inputs['Emission Color']); out.data.materials.append(om)
    out.visible_shadow = False
    snowm = mat('flake', base=(1, 1, 1, 1), emit=(1, 1, 1, 1), emitS=1.5)
    for i in range(160):
        sph('flake', random.uniform(.004, .009), (random.uniform(-4.5, -1.7), random.uniform(-1.4, .4), random.uniform(.6, 2.3)), snowm).visible_shadow = False
    # poster
    pm = mat('poster', tex='poster.png', rough=.75); pm.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .2
    bpy.ops.mesh.primitive_plane_add(size=1, location=(.98, .577, 1.5), rotation=(math.pi / 2, 0, 0)); pst = act(); pst.scale = (.34, .476, 1); pst.data.materials.append(pm)
    # a shelf of CDs over the desk
    box('shelf', (.7, .18, .022), (-.25, .52, 1.42), deskwood, bv=.003)
    for k, sx in enumerate((-.56, .06)): box('bracket', (.02, .16, .08), (sx, .53, 1.37), black, bv=.002)
    cols = ['#1b1b1b', '#c93a2b', '#e8e2d0', '#26407a', '#7a1f4a', '#d9a33a', '#111', '#3d6b4f', '#e0d6c2', '#5a2a82', '#222', '#b33', '#ddd', '#1f2f55', '#8a6d3b', '#111', '#c8c0a8', '#6a1a1a']
    x = -.58
    for i, c in enumerate(cols):
        tilt = math.radians(14) if i == len(cols) - 1 else 0
        box('cd', (.0105, .125, .142), (x, .515, 1.502), mat('spine%d' % i, base=hx(c), rough=.3, coat=.7), rot=(0, tilt, 0), bv=.001); x += .0115
    box('plant_pot', (.07, .07, .07), (.0, .52, 1.466), mat('pot', base=hx('#b9603a'), rough=.7), bv=.006)
    for i in range(9):
        a = i * 2.4; o = sph('leaf', .03, (.0 + math.cos(a) * .025, .52 + math.sin(a) * .025, 1.52 + i * .006), mat('leaf', base=hx('#2f5a2a'), rough=.5, sss=.2), scale=(1, .35, .12)); o.rotation_euler = (math.radians(30), math.radians(40 + i * 10), a)
    # a rug and the corner of the bed in the foreground
    box('rug', (1.8, 1.3, .012), (.1, -.55, .006), mat('rug', base=hx('#5a1e26'), rough=1, sheen=.8, bump=(300, .4)), bv=.004)
    box('bed', (1.4, 2.0, .45), (2.2, -1.2, .25), mat('duvet', base=hx('#6b7282'), rough=1, sheen=.7, bump=(60, .25)), bv=.08)
    # moonlight through the window, a faint cold fill
    sun = bpy.data.lights.new('moon', 'SUN'); sun.energy = 2.6; sun.color = (.62, .72, 1); sun.angle = math.radians(1.2)
    so = bpy.data.objects.new('moon', sun); sc.collection.objects.link(so); so.rotation_euler = Euler((math.radians(55), 0, math.radians(-100)))
    bg.inputs['Color'].default_value = hx('#0b0f1c'); bg.inputs['Strength'].default_value = .25
    fill = bpy.data.lights.new('fill', 'AREA'); fill.energy = 14; fill.size = 2; fill.color = (.55, .62, 1)
    fo = bpy.data.objects.new('fill', fill); sc.collection.objects.link(fo); fo.location = (0, -2.5, 2.2); fo.rotation_euler = (math.radians(55), 0, 0)
else:
    # the void: just the desk, its rug and the stars
    bpy.ops.mesh.primitive_cylinder_add(radius=1.05, depth=.012, location=(0, -.3, .006), vertices=128); rug = act(); rug.data.materials.append(mat('rug', base=hx('#3a1a3e'), rough=1, sheen=.8, bump=(300, .4))); bevel(rug, .005)
    # stars: tiny voronoi points in the world, plus a faint violet haze far away
    tc = wt.nodes.new('ShaderNodeTexCoord'); vo = wt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 260; vo.feature = 'DISTANCE_TO_EDGE' if False else 'F1'
    wt.links.new(tc.outputs['Generated'], vo.inputs['Vector'])
    rp = wt.nodes.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position = 0; rp.color_ramp.elements[0].color = (14, 14, 16, 1); rp.color_ramp.elements[1].position = .08; rp.color_ramp.elements[1].color = (0, 0, 0, 1)
    wt.links.new(vo.outputs['Distance'], rp.inputs['Fac'])
    # keep only ~5% of the cells, with varied brightness, so it reads as stars and not static
    sepc = wt.nodes.new('ShaderNodeSeparateColor'); wt.links.new(vo.outputs['Color'], sepc.inputs['Color'])
    gt = wt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .95; wt.links.new(sepc.outputs['Red'], gt.inputs[0])
    br = wt.nodes.new('ShaderNodeMath'); br.operation = 'MULTIPLY'; wt.links.new(gt.outputs[0], br.inputs[0]); wt.links.new(sepc.outputs['Green'], br.inputs[1])
    mm = wt.nodes.new('ShaderNodeMix'); mm.data_type = 'RGBA'; mm.blend_type = 'MULTIPLY'; mm.inputs['Factor'].default_value = 1
    wt.links.new(rp.outputs['Color'], mm.inputs[6]); wt.links.new(br.outputs[0], mm.inputs[7])
    nz = wt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 6
    wt.links.new(tc.outputs['Generated'], nz.inputs['Vector'])
    hz = wt.nodes.new('ShaderNodeValToRGB'); hz.color_ramp.elements[0].position = .5; hz.color_ramp.elements[0].color = (0, 0, 0, 1); hz.color_ramp.elements[1].position = .85; hz.color_ramp.elements[1].color = hx('#1a0f2e')
    wt.links.new(nz.outputs['Fac'], hz.inputs['Fac'])
    ad = wt.nodes.new('ShaderNodeMix'); ad.data_type = 'RGBA'; ad.blend_type = 'ADD'; ad.inputs['Factor'].default_value = 1
    wt.links.new(mm.outputs[2], ad.inputs[6]); wt.links.new(hz.outputs['Color'], ad.inputs[7])
    # stars only for the camera; lighting comes from the lamp and a cold rim
    lp = wt.nodes.new('ShaderNodeLightPath'); mx = wt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'
    wt.links.new(lp.outputs['Is Camera Ray'], mx.inputs['Factor']); mx.inputs[6].default_value = hx('#05060c'); wt.links.new(ad.outputs[2], mx.inputs[7]); wt.links.new(mx.outputs[2], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = 1
    rim = bpy.data.lights.new('rim', 'AREA'); rim.energy = 40; rim.size = 1.5; rim.color = (.55, .6, 1)
    ro = bpy.data.objects.new('rim', rim); sc.collection.objects.link(ro); ro.location = (1.6, 1.6, 1.8); ro.rotation_mode = 'QUATERNION'; ro.rotation_quaternion = (Vector((0, 0, .8)) - ro.location).to_track_quat('-Z', 'Y')
    # loose things drifting off: a floppy and some paper
    box('floppy', (.09, .093, .003), (.9, -.9, 1.25), mat('floppy', base=hx('#1d1d22'), rough=.4), rot=(.6, .3, .9), bv=.001)
    box('paper', (.21, .297, .0006), (-.95, -.4, 1.5), mat('paper', base=hx('#f2efe6'), rough=.9), rot=(1.1, -.4, .3), bv=0)

# CRT glow on the desk
glow = bpy.data.lights.new('screenglow', 'AREA'); glow.energy = 3.5; glow.size = .25; glow.size_y = .2; glow.color = (.45, .6, 1)
go = bpy.data.objects.new('screenglow', glow); sc.collection.objects.link(go)
go.location = ((sb[0] + sb[1]) / 2, sb[2] - .03, (sb[4] + sb[5]) / 2); go.rotation_euler = (math.radians(-90), 0, 0)

# ── camera ───────────────────────────────────────────────────────────────
cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d); sc.collection.objects.link(cam); sc.camera = cam
cam.location = Vector(A.get('cam', (-1.05, -2.15, 1.42))); tgt = Vector(A.get('target', (.02, .0, .98)))
cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (tgt - cam.location).to_track_quat('-Z', 'Y'); cam_d.lens = A.get('lens', 38)
cam_d.dof.use_dof = True; cam_d.dof.focus_distance = (tgt - cam.location).length; cam_d.dof.aperture_fstop = 4.0
W, H = A.get('size', [1440, 900]); sc.render.resolution_x, sc.render.resolution_y = W, H
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = A.get('spp', 128); sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True
sc.cycles.max_bounces = 10; sc.cycles.transmission_bounces = 8
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = A.get('exposure', 0)
sc.render.image_settings.file_format = 'PNG'
os.makedirs(os.path.dirname(os.path.abspath(A.get('out', 'out/x.png'))), exist_ok=True)
if not A.get('norender'):
    sc.render.filepath = os.path.abspath(A['out']); bpy.ops.render.render(write_still=True)
    print('done', A['out'])
