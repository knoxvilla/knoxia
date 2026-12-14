# Nibblo device, modelled and rendered in Blender (Cycles), one look per run.
# Usage: python nibblo2.py '{"key": "gloss-teal", "tex": "tex2", "out": "out2/gloss-teal", "spp": 128}'
# Look data (materials, flags, glTF parts) comes from tex2/meta.json, exported by themes3d_v4.html?tex.
import bpy, bmesh, math, json, sys, os, bisect, faulthandler; faulthandler.enable()
from mathutils import Vector, Matrix
from bpy_extras.object_utils import world_to_camera_view

A = json.loads(sys.argv[-1])
KEY = A['key']; TEX = A.get('tex', 'tex2')
I = json.load(open(os.path.join(TEX, 'meta.json')))[KEY]
DESIGN = I['design']; CLEAR = DESIGN != 'solid'
def tp(name): p = os.path.join(TEX, f'{KEY}-{name}'); return p if os.path.exists(p) else None

# ── helpers ────────────────────────────────────────────────────────────────
def lin(c): return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def full(h):
    h = (h or '#ffffff').lstrip('#'); return ''.join(c * 2 for c in h) if len(h) == 3 else h
def hexcol(h, a=1.0):
    h = full(h); r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)); return (lin(r), lin(g), lin(b), a)
def mixhex(a, b, t):
    a, b = full(a), full(b); ca = [int(a[i:i + 2], 16) for i in (0, 2, 4)]; cb = [int(b[i:i + 2], 16) for i in (0, 2, 4)]
    return '#' + ''.join('%02x' % round(x + (y - x) * t) for x, y in zip(ca, cb))
def SV(x, y): return ((x - 120) / 10.0, -(y - 168) / 10.0)
def bez(p0, p1, p2, p3, t):
    u = 1 - t; return tuple(u**3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t**3 * d for a, b, c, d in zip(p0, p1, p2, p3))
def path_pts(d, n=400):
    tok = d.replace('M', ' M ').replace('C', ' C ').replace('Z', ' Z ').split(); i = 0; pts = []; cur = None
    while i < len(tok):
        c = tok[i]; i += 1
        if c == 'M': cur = (float(tok[i]), float(tok[i + 1])); i += 2
        elif c == 'C':
            p1 = (float(tok[i]), float(tok[i + 1])); p2 = (float(tok[i + 2]), float(tok[i + 3])); p3 = (float(tok[i + 4]), float(tok[i + 5])); i += 6
            for k in range(n // 4): pts.append(bez(cur, p1, p2, p3, k / (n // 4)))
            cur = p3
    return pts
SHELL = 'M120 44 C176 44 219 98 224 170 C229 244 186 292 120 292 C54 292 11 244 16 170 C21 98 64 44 120 44 Z'
FACE = 'M120 68 C166 68 197 104 199 156 C201 210 168 240 120 240 C72 240 39 210 41 156 C43 104 74 68 120 68 Z'
OUT_S = [SV(*p) for p in path_pts(SHELL, 1600)]
SHELL_POLAR = sorted(((math.atan2(y, x), math.hypot(x, y)) for x, y in OUT_S)); ANGS = [a for a, _ in SHELL_POLAR]
def r_at(theta):
    P = SHELL_POLAR; i = bisect.bisect_left(ANGS, theta)
    a0, r0 = P[i - 1] if i > 0 else (P[-1][0] - 2 * math.pi, P[-1][1])
    a1, r1 = P[i] if i < len(P) else (P[0][0] + 2 * math.pi, P[0][1])
    t = (theta - a0) / ((a1 - a0) or 1); return r0 + (r1 - r0) * t
DF, DB, NEXP = 3.3, 2.6, 2.5
def z_front(x, y):
    th = math.atan2(y, x); rho = min(.999, math.hypot(x, y) / r_at(th))
    s = rho ** (NEXP / 2); t = math.sqrt(max(0, 1 - s * s)); return (t ** (2 / NEXP)) * DF
def rrect(x, y, w, h, r, n=10):
    pts = []; r = min(r, w / 2, h / 2)
    for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for k in range(n + 1): a = math.radians(a0 + 90 * k / n); pts.append(SV(cx + math.cos(a) * r, cy + math.sin(a) * r))
    out = []
    for p in pts:      # drop repeated points (pill ends share them)
        if not out or (p[0] - out[-1][0]) ** 2 + (p[1] - out[-1][1]) ** 2 > 1e-6: out.append(p)
    if (out[0][0] - out[-1][0]) ** 2 + (out[0][1] - out[-1][1]) ** 2 < 1e-6: out.pop()
    return out

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
body_coll = bpy.data.collections.new('body'); scene.collection.children.link(body_coll)
chain_coll = bpy.data.collections.new('chain'); scene.collection.children.link(chain_coll)

PB = {'base': 'Base Color', 'rough': 'Roughness', 'metal': 'Metallic', 'coat': 'Coat Weight', 'coatRough': 'Coat Roughness', 'trans': 'Transmission Weight', 'ior': 'IOR',
      'sss': 'Subsurface Weight', 'sheen': 'Sheen Weight', 'sheenTint': 'Sheen Tint', 'emit': 'Emission Color', 'emitS': 'Emission Strength', 'alpha': 'Alpha', 'film': 'Thin Film Thickness', 'filmIor': 'Thin Film IOR'}
def mat(name, tex=None, bump=None, emitTex=False, uvobj=None, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    for k, v in kw.items(): b.inputs[PB[k]].default_value = v
    if tex:
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(tex)); t.interpolation = 'Cubic'
        if uvobj:   # object-space mapping over the whole 240x300 svg box
            tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / 24.0, 1 / 30.0, 1); mp.inputs['Location'].default_value = (.5, .56, 0)
            nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
        if 'base' in kw and kw['base'][:3] != (1, 1, 1):
            mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1
            nt.links.new(t.outputs['Color'], mx.inputs[6]); mx.inputs[7].default_value = kw['base']; nt.links.new(mx.outputs[2], b.inputs['Base Color'])
        else: nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
        if emitTex: nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bump[0]; n.inputs['Detail'].default_value = 4
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump[1]; bp.inputs['Distance'].default_value = .02
        nt.links.new(n.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal']); nt.links.new(bp.outputs['Normal'], b.inputs['Coat Normal'])
    return m
def mat_from(name, d, **over):
    """A Principled material from a three.js material description."""
    if not isinstance(d, dict): d = {'color': '#ffffff', 'roughness': .3}
    kw = dict(base=hexcol(d['color']), rough=max(.02, d.get('roughness', .3)), metal=d.get('metalness', 0) or 0, coat=d.get('clearcoat', 0), coatRough=d.get('clearcoatRoughness', 0))
    if d.get('transmission', 0) > 0:
        kw['trans'] = d['transmission']; kw['ior'] = d.get('ior', 1.5)
        kw['base'] = hexcol(mixhex(d.get('attenuationColor') or d['color'], '#ffffff', .25))
    if d.get('sheen'): kw['sheen'] = d['sheen']; kw['sheenTint'] = hexcol(d.get('sheenColor') or '#ffffff')
    if d.get('iridescence'): kw['film'] = 380 * d['iridescence']; kw['filmIor'] = 1.45
    em = d.get('emissive')
    if em and em != '#000000' and d.get('emissiveIntensity', 0) > 0 and not d.get('hasMap'): kw['emit'] = hexcol(em); kw['emitS'] = d['emissiveIntensity'] * 1.5
    kw.update(over); return mat(name, **kw)
def obj(name, me, m=None, coll=None):
    o = bpy.data.objects.new(name, me); (coll or body_coll).objects.link(o)
    if m: o.data.materials.append(m)
    return o
def smooth(o):
    for p in o.data.polygons: p.use_smooth = True
def to_coll(o, coll=None):
    for c in list(o.users_collection): c.objects.unlink(o)
    (coll or body_coll).objects.link(o); return o
def active(): return bpy.context.active_object
def bool_cut(target, cutter):
    print('BOOL', cutter.name, len(cutter.data.vertices), flush=True)
    mod = target.modifiers.new('cut', 'BOOLEAN'); mod.operation = 'DIFFERENCE'; mod.object = cutter; mod.solver = 'EXACT'
    bpy.context.view_layer.objects.active = target; bpy.ops.object.modifier_apply(modifier=mod.name); bpy.data.objects.remove(cutter)
def prism(pts, z0, z1, name='cut'):
    bm = bmesh.new(); lo = [bm.verts.new((x, y, z0)) for x, y in pts]; hi = [bm.verts.new((x, y, z1)) for x, y in pts]; n = len(pts)
    for k in range(n): bm.faces.new((lo[k], lo[(k + 1) % n], hi[(k + 1) % n], hi[k]))
    bm.faces.new(list(reversed(lo))); bm.faces.new(hi); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return obj(name, me)
# three.js (svg units, y up, z out) -> this scene (svg/10); zs squashes depth so v4 parts fit the slimmer shell
def import_glb(path, zs=.1, coll=None):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(path)); new = [o for o in bpy.data.objects if o not in before]
    C = Matrix(((.1, 0, 0, 0), (0, 0, .1, 0), (0, -zs, 0, 0), (0, 0, 0, 1)))
    meshes = []
    for o in new:
        if o.type == 'MESH':
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = C @ mw; to_coll(o, coll); meshes.append(o)
    for o in new:
        if o.type != 'MESH': bpy.data.objects.remove(o)
    return meshes
def bbox(objs):
    xs, ys, zs = [], [], []
    for o in objs:
        for c in o.bound_box: v = o.matrix_world @ Vector(c); xs.append(v.x); ys.append(v.y); zs.append(v.z)
    return min(xs), max(xs), min(ys), max(ys), min(zs), max(zs)

# ── buttons first: their shapes decide the holes ─────────────────────────────
BUTTONS = [(88, 256), (120, 262), (152, 256)]
btn_parts = []
for i in range(3):
    g = tp(f'btn{i}.glb'); parts = import_glb(g) if g else None
    if parts:
        x0, x1, y0, y1, z0, z1 = bbox(parts); w, h = x1 - x0, y1 - y0; cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        for o in parts: o.matrix_world = Matrix.Translation((-cx, -cy, -z0)) @ o.matrix_world
        print('BTN', i, round(w, 2), round(h, 2), round(z1 - z0, 2))
        btn_parts.append({'parts': parts, 'w': min(w, 2.4), 'h': min(h, 2.0), 'round': abs(w - h) < .05 and I['buttonShape'][i] == 'orb'})
    else: btn_parts.append(None)
def hole_outline(i, grow=0.0):
    bx, by = BUTTONS[i]; bp = btn_parts[i]
    if not bp or bp['round']:
        r = (1.02 if not bp else bp['w'] / 2 + .06) + grow; x, y = SV(bx, by); return [(x + math.cos(2 * math.pi * k / 64) * r, y + math.sin(2 * math.pi * k / 64) * r) for k in range(64)]
    w, h = bp['w'] * 10 + 1.2 + grow * 20, bp['h'] * 10 + 1.2 + grow * 20
    return rrect(bx - w / 2, by - h / 2, w, h, min(w, h) * (.5 if I['buttonShape'][i] == 'pill' else .3))

# ── the shell: one smooth pebble, with a groove where the halves meet ───────
NT, NP = 256, 72
bm = bmesh.new(); grid = []
for j in range(NP + 1):
    phi = -math.pi / 2 + math.pi * j / NP; s, t = math.cos(phi), math.sin(phi)
    R = abs(s) ** (2 / NEXP); z = math.copysign(abs(t) ** (2 / NEXP), t) * (DF if t > 0 else DB)
    groove = 1 - .022 * math.exp(-(phi / .045) ** 2)
    grid.append([bm.verts.new((math.cos(th) * r_at(th) * R * groove, math.sin(th) * r_at(th) * R * groove, z)) for th in (-math.pi + 2 * math.pi * i / NT for i in range(NT))])
for j in range(NP):
    for i in range(NT):
        try: bm.faces.new((grid[j][i], grid[j][(i + 1) % NT], grid[j + 1][(i + 1) % NT], grid[j + 1][i]))
        except ValueError: pass
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
me = bpy.data.meshes.new('shell'); bm.to_mesh(me); bm.free()
S = I['shell']
if CLEAR:
    dist = S.get('attenuationDistance') or 120
    tint = mixhex(S.get('attenuationColor') or S['color'], '#ffffff', min(.95, .42 + .5 * min(1, dist / 400)))
    shell_mat = mat('shell', base=hexcol(tint), rough=max(.015, S.get('roughness', .03) * .6), trans=1.0, ior=S.get('ior', 1.49), coat=1.0, coatRough=.02, bump=(420, .03 if S.get('roughness', 0) < .1 else .1))
else:
    shell_mat = mat_from('shell', S, sss=.06 if S.get('metalness', 0) < .5 else 0, tex=tp('shellMap.png'), uvobj=True, bump=(420, .05 if S.get('roughness', .3) < .4 else .14))
shell = obj('shell', me, shell_mat); smooth(shell)
if CLEAR: shell.visible_shadow = False
ZC = z_front(*SV(120, 169))
# all four openings cut in one go (sequential exact booleans blow up on the square holes)
cutters = [prism(rrect(71.5, 125.5, 97, 87, 13.5), ZC - .32, ZC + 3)] + [prism(hole_outline(i), 0.4, 6) for i in range(3)]
bpy.ops.object.select_all(action='DESELECT')
for c in cutters: c.select_set(True)
bpy.context.view_layer.objects.active = cutters[0]; bpy.ops.object.join()
bool_cut(shell, cutters[0])
smooth(shell)
bev = shell.modifiers.new('bevel', 'BEVEL'); bev.width = .05; bev.segments = 3; bev.limit_method = 'ANGLE'; bev.angle_limit = math.radians(50)
shell.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
# a coloured line in the parting groove (glowing for Session, grime for Grungy)
if I.get('seamGlow') or I.get('seamColor'):
    cd = bpy.data.curves.new('seam', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = .06 if I.get('seamGlow') else .05; cd.bevel_resolution = 3
    sp = cd.splines.new('POLY'); P2 = OUT_S[::8]; sp.points.add(len(P2) - 1)
    for k, (x, y) in enumerate(P2): sp.points[k].co = (x * (.996 if I.get('seamGlow') else .981), y * (.996 if I.get('seamGlow') else .981), 0, 1)
    sp.use_cyclic_u = True
    seam = obj('seam', cd, mat('seam', base=hexcol(I.get('seamGlow') or I['seamColor']), rough=.7, **({'emit': hexcol(I['seamGlow']), 'emitS': 12} if I.get('seamGlow') else {})))
# moulded ribs down the left side (DORFic)
if I.get('ribs'):
    for k in range(6):
        x3 = -82 - k * 3.4; half = math.sqrt(max(0, 1 - (x3 / 104) ** 2)) * 124 * .62
        cd = bpy.data.curves.new('rib', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = .07; cd.bevel_resolution = 3; cd.use_fill_caps = True
        sp = cd.splines.new('POLY'); sp.points.add(40)
        for q in range(41):
            y3 = 6 - half * .55 + 2 * half * .55 * q / 40; x, y = x3 / 10, y3 / 10; sp.points[q].co = (x, y, z_front(x, y) - .02, 1)
        obj('rib', cd, shell_mat)

# ── faceplate on the curve of the front ──────────────────────────────────────
def curve_from(polys, name):
    cd = bpy.data.curves.new(name, 'CURVE'); cd.dimensions = '2D'; cd.fill_mode = 'BOTH'; cd.resolution_u = 2
    for pts in polys:
        sp = cd.splines.new('POLY'); sp.points.add(len(pts) - 1)
        for k, (x, y) in enumerate(pts): sp.points[k].co = (x, y, 0, 1)
        sp.use_cyclic_u = True
    return obj(name, cd)
def on_surface(o, lift, thick, cuts=7):
    bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.convert(target='MESH')
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(quad_method='BEAUTY', ngon_method='BEAUTY')
    bpy.ops.mesh.subdivide(number_cuts=cuts, smoothness=0); bpy.ops.object.mode_set(mode='OBJECT')
    for v in o.data.vertices: v.co.z = z_front(v.co.x, v.co.y) + lift
    smooth(o); o.select_set(False)
    dt = o.modifiers.new('nrm', 'DATA_TRANSFER'); dt.object = shell; dt.use_loop_data = True; dt.data_types_loops = {'CUSTOM_NORMAL'}; dt.loop_mapping = 'POLYINTERP_NEAREST'
    if thick: sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = thick; sol.offset = -1; sol.use_rim = True
    return o
def uv_rect(o, rect):
    x0, y0, w, h = rect; me = o.data
    if not me.uv_layers: me.uv_layers.new()
    uv = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; sx = v.x * 10 + 120; sy = 168 - v.y * 10
            uv[li].uv = ((sx - x0) / w, 1 - (sy - y0) / h)
rect = I['plateRect']; sticker = I['sticker']
outline = rrect(rect[0], rect[1], rect[2], rect[3], 16) if sticker else [SV(*p) for p in path_pts(FACE, 600)]
plate = curve_from([outline, rrect(71.5, 125.5, 97, 87, 13.5)], 'plate'); on_surface(plate, .07, .1)
uv_rect(plate, rect)
PM = I.get('plateMat') or {}
pkw = dict(rough=max(.05, PM.get('roughness', .32)), coat=PM.get('clearcoat', .6), coatRough=max(.02, PM.get('clearcoatRoughness', .1)), metal=PM.get('metalness', 0) or 0)
if PM.get('iridescence'): pkw.update(film=380 * PM['iridescence'], filmIor=1.45)
emit_plate = PM.get('emissive') not in (None, '#000000') and PM.get('emissiveIntensity', 0) > 0
if emit_plate: pkw.update(emitS=PM['emissiveIntensity'] * .9)
plate.data.materials.append(mat('plate', tex=tp('plate.png'), emitTex=emit_plate, **pkw))
cx = sum(p[0] for p in outline) / len(outline); cy = sum(p[1] for p in outline) / len(outline)
ring = curve_from([[(cx + (x - cx) * 1.02, cy + (y - cy) * 1.02) for x, y in outline]], 'groove'); on_surface(ring, .015, .02, 5)
ring.data.materials.append(mat('groove', base=(.01, .01, .012, 1), rough=.8))
if I.get('rimGlow'):   # Vista: a glowing line round the faceplate
    cd = bpy.data.curves.new('rim', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = .04; cd.bevel_resolution = 2
    sp = cd.splines.new('POLY'); P2 = outline[::4]; sp.points.add(len(P2) - 1)
    for k, (x, y) in enumerate(P2): x2, y2 = cx + (x - cx) * 1.005, cy + (y - cy) * 1.005; sp.points[k].co = (x2, y2, z_front(x2, y2) + .13, 1)
    sp.use_cyclic_u = True; obj('rimglow', cd, mat('rimglow', base=hexcol(I['rimGlow']), emit=hexcol(I['rimGlow']), emitS=6))
if I.get('tape'):      # Grungy: a strip of duct tape across the top right
    tcx, tcy = SV(172, 96); a = -.62; hw, hh = 3.7, 1.0
    pts = [(tcx + math.cos(a) * dx - math.sin(a) * dy, tcy + math.sin(a) * dx + math.cos(a) * dy) for dx, dy in ((-hw, -hh), (hw, -hh), (hw, hh), (-hw, hh))]
    tape = curve_from([pts], 'tape'); on_surface(tape, .2, .015, 12)
    tm = mat('tape', base=hexcol('#b9bcc2'), rough=.42, metal=.35, bump=(60, .25)); tape.data.materials.append(tm)

# ── the screen: recessed bezel, LCD, glass ──────────────────────────────────
bz = curve_from([rrect(71.5, 125.5, 97, 87, 13.5), rrect(77, 131, 86, 76, 7)], 'bezel')
bz.data.extrude = .09; bz.location.z = ZC - .09; bz.data.bevel_depth = .02
bz.data.materials.append(mat('bezel', base=hexcol('#e6e9ed'), metal=1, rough=.14) if I.get('steelBezel') else mat('bezel', base=(.012, .014, .016, 1), rough=.3, coat=.6))
lcd = curve_from([rrect(77, 131, 86, 76, 7)], 'lcd'); lcd.location.z = ZC - .26
lcd.data.materials.append(mat('lcd', base=hexcol((I.get('lcd') or {}).get('bg', ['#a7b78b'])[-1] if isinstance((I.get('lcd') or {}).get('bg'), list) else '#a7b78b'), rough=.85))
lens = curve_from([rrect(72, 126, 96, 86, 13)], 'lens'); lens.data.extrude = .03; lens.location.z = ZC + .06
lens.visible_shadow = False
lens.data.materials.append(mat('glass', base=(1, 1, 1, 1), rough=0, trans=1.0, ior=1.5))

# ── buttons in their sockets ─────────────────────────────────────────────────
collar_mat = mat_from('collar', I.get('collar'))
for i, (bx, by) in enumerate(BUTTONS):
    x, y = SV(bx, by); z = z_front(x, y); bp = btn_parts[i]
    if bp:
        for o in bp['parts']: o.matrix_world = Matrix.Translation((x, y, z - .5)) @ o.matrix_world
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.9, location=(x, y, z - .32), segments=64, ring_count=32)
        b = to_coll(active()); b.scale.z = .62; smooth(b)
        bm_ = I['buttons'][i]
        b.data.materials.append(mat_from('btn%d' % i, bm_, sss=.15 if isinstance(bm_, dict) and not bm_.get('metalness') else 0, **({'emit': hexcol(I['buttonGlow']), 'emitS': 3} if I.get('buttonGlow') else {})))
    # the collar: a soft ring that follows the hole
    cd = bpy.data.curves.new('collar', 'CURVE'); cd.dimensions = '3D'; cd.bevel_depth = .075; cd.bevel_resolution = 4
    sp = cd.splines.new('POLY'); P2 = hole_outline(i, .02); sp.points.add(len(P2) - 1)
    for k, (px, py) in enumerate(P2): sp.points[k].co = (px, py, z_front(px, py) - .05, 1)
    sp.use_cyclic_u = True; obj('collar', cd, collar_mat)
    sock = prism(hole_outline(i, -.01), z - 1.5, z - .55, 'sock'); sock.data.materials.append(mat('sock', base=(.02, .02, .02, 1), rough=.9))

# ── loop, ball chain, charm ──────────────────────────────────────────────────
tx, ty = SV(120, 46)
bpy.ops.mesh.primitive_torus_add(major_radius=.84, minor_radius=.4, location=(tx, ty, 0), major_segments=48, minor_segments=24)
tab = to_coll(active()); tab.data.materials.append(shell_mat); smooth(tab)
chain_mat = mat_from('chain', I.get('chain'))
def loop_pt(t):
    a = 2 * math.pi * t
    return Vector((math.sin(a) * 1.55 * (1 - .35 * math.cos(a)), ty + 2.7 - math.cos(a) * 2.7, math.sin(a) * .25))
L = 0; prev = loop_pt(0); M = 2000; acc = [0]
for k in range(1, M + 1): p = loop_pt(k / M); L += (p - prev).length; acc.append(L); prev = p
N = int(L / .5); pts = []
for i in range(N): k = bisect.bisect_left(acc, i * L / N); pts.append((loop_pt(k / M), k / M))
for p, t in pts:
    if abs(t - .5) < .05: continue
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.2, location=p, segments=24, ring_count=12); b = to_coll(active(), chain_coll); b.data.materials.append(chain_mat); smooth(b)
for i in range(N):
    p, _ = pts[i]; q, _ = pts[(i + 1) % N]; d = q - p
    bpy.ops.mesh.primitive_cylinder_add(radius=.05, depth=d.length, location=(p + q) / 2, vertices=8)
    l = to_coll(active(), chain_coll); l.rotation_mode = 'QUATERNION'; l.rotation_quaternion = d.to_track_quat('Z', 'Y'); l.data.materials.append(chain_mat)
bpy.ops.mesh.primitive_cylinder_add(radius=.26, depth=1.0, location=loop_pt(.5), vertices=32)
cl = to_coll(active(), chain_coll); cl.rotation_euler.y = math.pi / 2; cl.data.materials.append(chain_mat); cl.modifiers.new('b', 'BEVEL').width = .08; smooth(cl)
if tp('charm.glb'):
    rp = loop_pt(.24)
    bpy.ops.mesh.primitive_torus_add(major_radius=.42, minor_radius=.08, location=(rp.x + .25, rp.y - .25, rp.z + .2), major_segments=32, minor_segments=10)
    jr = to_coll(active(), chain_coll); jr.rotation_euler.y = 1.2; jr.data.materials.append(chain_mat); smooth(jr)
    parts = import_glb(tp('charm.glb'), .1, chain_coll)
    x0, x1, y0, y1, z0, z1 = bbox(parts)
    sc = min(1.0, 2.6 / max(x1 - x0, y1 - y0))       # keep charms a sensible size next to the egg
    for o in parts:
        o.matrix_world = Matrix.Translation((rp.x + .5, rp.y - .55, 3.2)) @ Matrix.Scale(sc, 4) @ Matrix.Translation((-(x0 + x1) / 2, -y1, -(z0 + z1) / 2)) @ o.matrix_world

# ── what shows through a clear shell ─────────────────────────────────────────
if CLEAR:
    B = I.get('board') or {}
    if tp('board.png'):
        S2 = [(x * .86, y * .86) for x, y in OUT_S[::4]]
        bd = curve_from([S2], 'board'); bd.data.extrude = .08; bd.location.z = -.3
        bpy.context.view_layer.objects.active = bd; bd.select_set(True); bpy.ops.object.convert(target='MESH'); bd.select_set(False)
        uv_rect(bd, [0, 0, 240, 300])
        bd.data.materials.append(mat('board', tex=tp('board.png'), rough=.12 if B.get('chrome') else .35, metal=.9 if B.get('chrome') else 0, coat=.7, coatRough=.2, emitTex=bool(B.get('glowTraces')), **({'emitS': 1.6} if B.get('glowTraces') else {})))
        metal = mat('metal', base=hexcol('#ffffff' if B.get('chrome') else (B.get('metal') or '#d6dae0')), metal=1.0, rough=.06 if B.get('chrome') else .22)
        def add(prim, loc, mtl, **kw):
            getattr(bpy.ops.mesh, prim)(location=loc, **kw); o = to_coll(active()); o.data.materials.append(mtl); smooth(o); return o
        sleeve = mat('sleeve', base=hexcol(B.get('sleeve') or '#2a52c9'), rough=.35, coat=.8)
        for (sx, sy) in ((44, 128), (44, 172)):
            x, y = SV(sx, sy); add('primitive_cylinder_add', (x, y, .4), sleeve, radius=.64, depth=1.3, vertices=40); add('primitive_cylinder_add', (x, y, 1.07), metal, radius=.58, depth=.05, vertices=40)
        x, y = SV(200, 160); add('primitive_cylinder_add', (x, y, -.08), mat('holder', base=(.02, .02, .02, 1), rough=.6), radius=1.7, depth=.24, vertices=64); add('primitive_cylinder_add', (x, y, .14), metal, radius=1.45, depth=.32, vertices=64)
        x, y = SV(116, 72); cpu = add('primitive_cube_add', (x, y, -.08), mat('cpu', base=(.015, .016, .02, 1), rough=.45, coat=.3), size=2.2); cpu.scale.z = .12; cpu.rotation_euler.z = math.pi / 4
        led = B.get('led') or '#ff3b30'
        x, y = SV(150, 66); add('primitive_uv_sphere_add', (x, y, -.2), mat('led', base=hexcol(led), emit=hexcol(led), emitS=8, rough=.1), radius=.24)
        x, y = SV(172, 92); add('primitive_cylinder_add', (x, y, -.16), mat('brass', base=hexcol('#c9a54a'), metal=.85, rough=.3), radius=1.1, depth=.14, vertices=48)
        x, y = SV(176, 232); blob = add('primitive_uv_sphere_add', (x, y, -.22), mat('blob', base=hexcol(B.get('blob') or '#0c0c0c'), rough=.15, coat=1.0), radius=.9); blob.scale = (1.2, .9, .4)
        for (px, py) in ((52, 110), (188, 110), (70, 272), (170, 272)):
            x, y = SV(px, py); add('primitive_cylinder_add', (x, y, -1.2), mat('post', base=hexcol(B.get('back') or '#ffffff'), rough=.4), radius=.56, depth=1.8, vertices=32)
            add('primitive_cylinder_add', (x, y, -.12), metal, radius=.36, depth=.14, vertices=32)
    if tp('interior.glb'):      # Aero water and fish, Vista ribbons, DORFic chassis
        for o in import_glb(tp('interior.glb'), .08):
            o.visible_shadow = False
            c = sum((o.matrix_world @ Vector(b) for b in o.bound_box), Vector()) / 8
            if c.length > .5 and c.xy.length > .9 * r_at(math.atan2(c.y, c.x)): bpy.data.objects.remove(o); continue
            for m in o.data.materials:
                if not m or not m.use_nodes: continue
                b = m.node_tree.nodes.get('Principled BSDF')
                if not b: continue
                b.inputs['Sheen Weight'].default_value *= .2          # three.js sheen reads far stronger in Cycles: fish looked washed out
                es = b.inputs['Emission Strength'].default_value
                if es > 1.2: b.inputs['Emission Strength'].default_value = 1.2
                if es > 1 and not b.inputs['Base Color'].is_linked: b.inputs['Base Color'].default_value = b.inputs['Emission Color'].default_value   # ribbons: keep the colour saturated

# ── lights, world, camera ────────────────────────────────────────────────────
def area(name, loc, size, power, color=(1, 1, 1), sy=None):
    ld = bpy.data.lights.new(name, 'AREA'); ld.shape = 'ELLIPSE'; ld.size = size; ld.size_y = sy or size; ld.energy = power; ld.color = color
    o = bpy.data.objects.new(name, ld); scene.collection.objects.link(o); o.location = loc
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat('-Z', 'Y')
    o.visible_transmission = False   # no light-box rectangles seen through the glass
    return o
area('key', (-14, 16, 18), 14, 9000 * (1.2 if CLEAR else 1), sy=5)
strip = area('strip', (18, -2, 8), 2.5, 2600, sy=16)
if CLEAR: strip.visible_glossy = False   # it bounced around inside the glass as a white blob
area('fill', (0, -18, 10), 18, 700, (0.9, 0.95, 1.0), sy=3)
area('rim', (8, 10, -14), 8, 2500)
area('top', (4, 22, 4), 8, 1500, sy=2)
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
wt = world.node_tree; bg = wt.nodes['Background']
tc = wt.nodes.new('ShaderNodeTexCoord'); sep = wt.nodes.new('ShaderNodeSeparateXYZ'); ramp = wt.nodes.new('ShaderNodeValToRGB')
wt.links.new(tc.outputs['Generated'], sep.inputs[0]); wt.links.new(sep.outputs['Z'], ramp.inputs['Fac']); wt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
E = ramp.color_ramp.elements
if I.get('env') == 'bliss':     # Y2K chrome reflects a bright pastel sky and a green hill
    # chrome only looks like chrome with a hard horizon to reflect: dark below, a bright line, pastel sky above
    # (this scene's up is +Y, so the sky runs along Y, remapped from -1..1)
    mr = wt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1; mr.inputs['From Max'].default_value = 1
    wt.links.new(sep.outputs['Y'], mr.inputs['Value']); wt.links.new(mr.outputs['Result'], ramp.inputs['Fac'])
    E[0].position = .3; E[0].color = hexcol('#241d3a'); E[1].position = .92; E[1].color = hexcol('#7fb6ff')
    for p, c in ((.47, '#5b4c9a'), (.5, '#ffffff'), (.53, '#ffd0ee'), (.66, '#ff9fd8')): e = E.new(p); e.color = hexcol(c)
    bg.inputs['Strength'].default_value = 1.0
elif I.get('env') == 'room':
    E[0].position = .35; E[0].color = hexcol('#140f08'); E[1].position = .85; E[1].color = hexcol('#8a7a5a'); bg.inputs['Strength'].default_value = .55
else:
    E[0].position = .35; E[0].color = (.015, .016, .02, 1); E[1].position = .85; E[1].color = (.55, .58, .62, 1); bg.inputs['Strength'].default_value = .6
cam_d = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cam_d); scene.collection.objects.link(cam)
cam.location = (0, 1.4, 110); scene.camera = cam; cam_d.sensor_fit = 'HORIZONTAL'; cam_d.sensor_width = 36; cam_d.lens = 36 * 110 / 27.2; cam_d.clip_end = 500
W, H = A.get('size', [680, 860])
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = A.get('spp', 128); scene.cycles.use_denoising = True
scene.cycles.max_bounces = 16; scene.cycles.transmission_bounces = 16; scene.cycles.glossy_bounces = 8; scene.cycles.transparent_max_bounces = 16
scene.render.film_transparent = True; scene.cycles.film_transparent_glass = True
scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = 'AgX - Base Contrast'
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'
scene.cycles.use_adaptive_sampling = True

bpy.context.view_layer.update()   # the camera's matrix must be current before projecting
def proj(x, y, z):
    v = world_to_camera_view(scene, cam, Vector((x, y, z))); return [round(v.x * W, 1), round((1 - v.y) * H, 1)]
meta = {'size': [W, H], 'name': I['name'], 'look': I['look'], 'design': DESIGN, 'species': I['species'], 'lcdStyle': I.get('lcd') or {}, 'lcdEmissive': I.get('lcdEmissive', 0),
  'lcd': {'tl': proj(*SV(77, 131), ZC - .26), 'br': proj(*SV(163, 207), ZC - .26)},
  'buttons': [{'c': proj(*SV(bx, by), z_front(*SV(bx, by))), 'r': round(proj(SV(bx, by)[0] + 1.0, SV(bx, by)[1], z_front(*SV(bx, by)))[0] - proj(*SV(bx, by), z_front(*SV(bx, by)))[0], 1)} for bx, by in BUTTONS],
  'icons': [proj(*SV(120 + (i - 1.5) * 24, yy), z_front(*SV(120 + (i - 1.5) * 24, yy)) + .17) for yy in (117, 222) for i in range(4)],
  'iconSize': round(proj(.8, 0, ZC)[0] - proj(0, 0, ZC)[0], 1), 'pivot': proj(tx, ty, 0)}
os.makedirs(os.path.dirname(A['out']) or '.', exist_ok=True)
json.dump(meta, open(A['out'] + '-meta.json', 'w'))
layers = A.get('layers', ['body', 'chain'])
if 'body' in layers:
    chain_coll.hide_render = True
    scene.render.filepath = os.path.abspath(A['out'] + '-body.png'); bpy.ops.render.render(write_still=True)
if 'chain' in layers:
    chain_coll.hide_render = False
    for o in body_coll.objects: o.hide_render = True
    tab.hide_render = False; tab.is_holdout = True     # the loop masks the chain where it passes behind it
    scene.cycles.samples = 64
    scene.render.filepath = os.path.abspath(A['out'] + '-chain.png'); bpy.ops.render.render(write_still=True)
print('done', A['out'])
