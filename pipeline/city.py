"""Procedural early-Indian fortified city (timber, mud brick, thatch) for Cycles.
Layout follows the Arthashastra fort-city idea (moat, rampart, four gates, royal roads, palace north of centre,
trade quarters, cremation ground and cattle outside) and the look of city scenes on Sanchi / Bharhut reliefs
(barrel roofs, balconies, toranas).  Sizes are game-scale, not a reconstruction of the excavated site."""
import bpy, bmesh, math, random, numpy as np

R = random.Random(7)
CITY = dict(x0=-210, x1=210, y0=-180, y1=180, river_x=330)

# ---------------------------------------------------------------- mesh builder
# wall materials carry two weathering shades after their colours (rain streak, soot): a builder's tint t (0..1) picks
# among the colours (stored as t * WSCALE), a vertex tint vt (MB.add) is stored as given, so a patch can run from a
# wall colour (wall_u) at one edge to streak (STREAK_U) or soot (1.0) at the other (tile_export LOOKS: the same palettes)
WALL_COLOURS = {'lime': 6, 'mud': 6, 'brick': 2}                               # colours before the two weathering shades
WSCALE = {k: (n - 1) / (n + 1.0) for k, n in WALL_COLOURS.items()}
STREAK_U = {k: n / (n + 1.0) for k, n in WALL_COLOURS.items()}
TINT_LEVELS = 8                                                                 # tile_export.TINT_LEVELS (a shared mesh's tint is rounded to these)

def wall_u(mat, t):
    """Stored tint of a wall of colour t (0..1), rounded to the middle of a TINT_LEVELS step that is still a wall colour (so
    a wall drawn as a shared mesh has exactly the colour its weathering patches fade into)."""
    if mat not in WSCALE: return t
    top = WSCALE[mat]; u = t * top; k = min(TINT_LEVELS - 1, int(u * TINT_LEVELS))
    while k > 0 and (k + 0.5) / TINT_LEVELS > top: k -= 1
    return (k + 0.5) / TINT_LEVELS

class MB:
    def __init__(s): s.d = {}; s.trees = None; s.eaves = []; s.lv = {}; s.level = None
    def add(s, mat, verts, faces, tint=None, frame=None, vt=None):
        """vt: a stored tint per corner (wall_u, STREAK_U, 1.0 = soot) instead of one tint for all.  s.level: when set,
        the ground height the corners stand on (tile_build sets the whole house level on it instead of on the ground
        under each corner)."""
        v, f, t = s.d.setdefault(mat, ([], [], []))
        if frame is not None:
            cx, cy, a = frame; c, sn = math.cos(a), math.sin(a)
            verts = [(cx + x * c - y * sn, cy + x * sn + y * c, z) for x, y, z in verts]
        n = len(v); v.extend(verts); f.extend([tuple(i + n for i in fc) for fc in faces])
        if vt is not None: t.extend(vt)
        else:
            if tint is None: tint = R.random(); tint = (int(tint * 3) * 3 + 0.5) / TINT_LEVELS if mat == 'timber' else tint   # (timber: three shades)
            t.extend([tint * WSCALE.get(mat, 1.0)] * len(verts))
        s.lv.setdefault(mat, []).extend([s.level] * len(verts))
        return verts
    def build(s, mats, smooth=('leaf', 'water', 'gold', 'people', 'street', 'goods', 'skin')):
        obs = {}
        for k, (v, f, t) in s.d.items():
            me = bpy.data.meshes.new('city_' + k); me.from_pydata(v, [], f); me.update()
            a = me.attributes.new('tint', 'FLOAT', 'POINT'); a.data.foreach_set('value', t)
            if k in smooth:
                for p in me.polygons: p.use_smooth = True
            ob = bpy.data.objects.new('city_' + k, me); bpy.context.scene.collection.objects.link(ob)
            me.materials.append(mats[k]); obs[k] = ob
            print('  mesh', k, len(v), 'verts')
        return obs

# ---------------------------------------------------------------- primitives (local coords)
def box(w, d, h, z0=0.0, taper=0.0, x=0.0, y=0.0, top=True):
    a, b = w / 2, d / 2; c, e = a - taper, b - taper
    v = [(x - a, y - b, z0), (x + a, y - b, z0), (x + a, y + b, z0), (x - a, y + b, z0),
         (x - c, y - e, z0 + h), (x + c, y - e, z0 + h), (x + c, y + e, z0 + h), (x - c, y + e, z0 + h)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)] + ([(4, 5, 6, 7)] if top else [])
    return v, f

def walls(w, d, h, z0, doors):
    """The box of a hall with doorways: doors = [(side 's' or 'e', middle along that side, width, height)].  Every piece of
    wall has corners of its own, so that no collider made piece by piece closes a doorway again."""
    a, b = w / 2, d / 2; v, f = [], []
    def sheet(at, u0, u1, h0, h1):
        k = len(v); v.extend([(*at(u0), z0 + h0), (*at(u1), z0 + h0), (*at(u1), z0 + h1), (*at(u0), z0 + h1)]); f.append((k, k + 1, k + 2, k + 3))
    for side, at, half in (('s', lambda u: (u, -b), a), ('e', lambda u: (a, u), b), ('n', lambda u: (-u, b), a), ('w', lambda u: (-a, -u), b)):
        u = -half
        for _, m, dw, dh in sorted((q for q in doors if q[0] == side), key=lambda q: q[1]):
            sheet(at, u, m - dw / 2, 0, h); sheet(at, m - dw / 2, m + dw / 2, dh, h); u = m + dw / 2
        sheet(at, u, half, 0, h)
    k = len(v); v.extend([(-a, -b, z0 + h), (a, -b, z0 + h), (a, b, z0 + h), (-a, b, z0 + h)]); f.append((k, k + 1, k + 2, k + 3))
    return v, f

def gable(w, d, h, z0, over=0.5, x=0.0, y=0.0, drop=0.25):
    a, b = w / 2 + over, d / 2 + over
    v = [(x - a, y - b, z0 - drop), (x + a, y - b, z0 - drop), (x + a, y + b, z0 - drop), (x - a, y + b, z0 - drop), (x - a, y, z0 + h), (x + a, y, z0 + h)]
    return v, [(0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5), (3, 2, 1, 0)]

def hip(w, d, h, z0, over=0.5, x=0.0, y=0.0, drop=0.25):
    a, b = w / 2 + over, d / 2 + over; r = max(0.2, a - b * 0.9)
    v = [(x - a, y - b, z0 - drop), (x + a, y - b, z0 - drop), (x + a, y + b, z0 - drop), (x - a, y + b, z0 - drop), (x - r, y, z0 + h), (x + r, y, z0 + h)]
    return v, [(0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5), (3, 2, 1, 0)]

def barrel(w, d, hk, z0, n=10, x=0.0, y=0.0):
    v = []; a = w / 2
    for sx in (-a, a):
        for i in range(n + 1):
            th = math.pi * i / n; v.append((x + sx, y - d / 2 * math.cos(th), z0 + hk * math.sin(th)))
    f = [(i, n + 1 + i, n + 2 + i, i + 1) for i in range(n)]
    f += [tuple(range(n, -1, -1)), tuple(range(n + 1, 2 * n + 2))]
    return v, f

def cyl(r, h, z0=0.0, n=12, x=0.0, y=0.0, r2=None, cap=True):
    r2 = r if r2 is None else r2
    v = [(x + r * math.cos(2 * math.pi * i / n), y + r * math.sin(2 * math.pi * i / n), z0) for i in range(n)]
    v += [(x + r2 * math.cos(2 * math.pi * i / n), y + r2 * math.sin(2 * math.pi * i / n), z0 + h) for i in range(n)]
    f = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + ([tuple(range(n, 2 * n))] if cap and r2 > 0.01 else [])
    return v, f

def cone(r, h, z0, n=12, x=0.0, y=0.0): return cyl(r, h, z0, n, x, y, r2=0.02, cap=False)

_ICO = None
def blob(r, x, y, z, sq=1.0, jit=0.22):
    global _ICO
    if _ICO is None:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0)
        _ICO = ([tuple(v.co) for v in bm.verts], [tuple(v.index for v in f.verts) for f in bm.faces]); bm.free()
    v = []
    for (a, b, c) in _ICO[0]:
        k = r * (1 + R.uniform(-jit, jit)); v.append((x + a * k, y + b * k, z + c * k * sq))
    return v, _ICO[1]

# ---------------------------------------------------------------- materials
def _m(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    return m, nt, nt.nodes['Principled BSDF']
def _n(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def _ramp(nt, cols, src):
    r = _n(nt, 'ShaderNodeValToRGB'); el = r.color_ramp.elements
    while len(el) < len(cols): el.new(0.5)
    for i, c in enumerate(cols): el[i].position = i / (len(cols) - 1); el[i].color = (*c, 1)
    nt.links.new(src, r.inputs[0]); return r
def _noise(nt, scale, detail=4, rough=0.6, vec=None, st=(1, 1, 1)):
    n = _n(nt, 'ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
    g = _n(nt, 'ShaderNodeNewGeometry'); mp = _n(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = st
    nt.links.new(vec or g.outputs['Position'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], n.inputs['Vector']); return n
def _mul(nt, a, b, fac=1.0):
    m = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); m.inputs[0].default_value = fac; nt.links.new(a, m.inputs[1]); nt.links.new(b, m.inputs[2]); return m
def _bump(nt, pr, h, strength=0.3, dist=0.05):
    b = _n(nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = dist
    nt.links.new(h, b.inputs['Height']); nt.links.new(b.outputs[0], pr.inputs['Normal'])

def tinted(name, cols, rough=0.85, n1=0.7, n2=12.0, bump=0.3, base_dirt=True, stripes=None, var=(0.72, 1.08), cracks=0.0):
    m, nt, pr = _m(name); pr.inputs['Roughness'].default_value = rough
    at = _n(nt, 'ShaderNodeAttribute', attribute_name='tint'); col = _ramp(nt, cols, at.outputs['Fac'])
    big = _noise(nt, n1, 5); mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = var[0]; mr.inputs[4].default_value = var[1]
    nt.links.new(big.outputs['Fac'], mr.inputs[0]); last = _mul(nt, col.outputs[0], mr.outputs[0])
    fine = _noise(nt, n2, 4, 0.7, st=stripes or (1, 1, 1))
    if stripes:
        m2 = _n(nt, 'ShaderNodeMapRange'); m2.inputs[1].default_value = 0.3; m2.inputs[2].default_value = 0.7; m2.inputs[3].default_value = 0.62; m2.inputs[4].default_value = 1.05
        nt.links.new(fine.outputs['Fac'], m2.inputs[0]); last = _mul(nt, last.outputs[0], m2.outputs[0])
    if base_dirt:  # darker, damp band near the ground
        g = _n(nt, 'ShaderNodeNewGeometry'); sx = _n(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'], sx.inputs[0])
        ad = _n(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(sx.outputs['Z'], ad.inputs[0]); nt.links.new(big.outputs['Fac'], ad.inputs[1])
        m3 = _n(nt, 'ShaderNodeMapRange'); m3.inputs[1].default_value = 0.45; m3.inputs[2].default_value = 1.6; m3.inputs[3].default_value = 0.55; m3.inputs[4].default_value = 1.0
        nt.links.new(ad.outputs[0], m3.inputs[0]); last = _mul(nt, last.outputs[0], m3.outputs[0])
    if cracks:
        g2 = _n(nt, 'ShaderNodeNewGeometry'); vo = _n(nt, 'ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = cracks
        nt.links.new(g2.outputs['Position'], vo.inputs['Vector'])
        m4 = _n(nt, 'ShaderNodeMapRange'); m4.inputs[1].default_value = 0.0; m4.inputs[2].default_value = 0.012; m4.inputs[3].default_value = 0.72; m4.inputs[4].default_value = 1.0
        nt.links.new(vo.outputs['Distance'], m4.inputs[0]); last = _mul(nt, last.outputs[0], m4.outputs[0])
    nt.links.new(last.outputs[0], pr.inputs['Base Color']); _bump(nt, pr, fine.outputs['Fac'], bump)
    return m

def mat_street(name='street'):
    """Trodden earth road: colour at several scales, pebbles, darker damp patches that are a little glossy."""
    m, nt, pr = _m(name)
    a = _noise(nt, 0.35, 6, 0.65); col = _ramp(nt, [(0.115, 0.082, 0.052), (0.19, 0.145, 0.095), (0.26, 0.205, 0.135), (0.21, 0.16, 0.10)], a.outputs['Fac'])
    fine = _noise(nt, 7.0, 6, 0.75); mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = 0.6; mr.inputs[4].default_value = 1.15; nt.links.new(fine.outputs['Fac'], mr.inputs[0])
    last = _mul(nt, col.outputs[0], mr.outputs[0])
    g = _n(nt, 'ShaderNodeNewGeometry'); vo = _n(nt, 'ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 22.0; nt.links.new(g.outputs['Position'], vo.inputs['Vector'])
    pm = _n(nt, 'ShaderNodeMapRange'); pm.inputs[1].default_value = 0.0; pm.inputs[2].default_value = 0.12; pm.inputs[3].default_value = 1.5; pm.inputs[4].default_value = 1.0
    nt.links.new(vo.outputs['Distance'], pm.inputs[0]); last = _mul(nt, last.outputs[0], pm.outputs[0])
    wet = _noise(nt, 0.22, 4, 0.5, st=(1, 0.5, 1)); wm = _n(nt, 'ShaderNodeMapRange'); wm.inputs[1].default_value = 0.56; wm.inputs[2].default_value = 0.66
    nt.links.new(wet.outputs['Fac'], wm.inputs[0])
    dk = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); nt.links.new(wm.outputs[0], dk.inputs[0]); nt.links.new(last.outputs[0], dk.inputs[1]); dk.inputs[2].default_value = (0.45, 0.42, 0.40, 1)
    nt.links.new(dk.outputs[0], pr.inputs['Base Color'])
    rr = _n(nt, 'ShaderNodeMapRange'); rr.inputs[3].default_value = 0.95; rr.inputs[4].default_value = 0.22; nt.links.new(wm.outputs[0], rr.inputs[0]); nt.links.new(rr.outputs[0], pr.inputs['Roughness'])
    ad = _n(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(fine.outputs['Fac'], ad.inputs[0]); nt.links.new(vo.outputs['Distance'], ad.inputs[1]); _bump(nt, pr, ad.outputs[0], 0.6, 0.03)
    return m

def mat_brick(name='brick'):
    m, nt, pr = _m(name); pr.inputs['Roughness'].default_value = 0.9
    g = _n(nt, 'ShaderNodeNewGeometry'); sx = _n(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'], sx.inputs[0])
    ad = _n(nt, 'ShaderNodeMath', operation='ADD'); nt.links.new(sx.outputs['X'], ad.inputs[0]); nt.links.new(sx.outputs['Y'], ad.inputs[1])
    cx = _n(nt, 'ShaderNodeCombineXYZ'); nt.links.new(ad.outputs[0], cx.inputs[0]); nt.links.new(sx.outputs['Z'], cx.inputs[1])
    b = _n(nt, 'ShaderNodeTexBrick'); b.inputs['Scale'].default_value = 2.2; b.inputs['Color1'].default_value = (0.17, 0.125, 0.09, 1); b.inputs['Color2'].default_value = (0.235, 0.18, 0.125, 1)
    b.inputs['Mortar'].default_value = (0.26, 0.21, 0.16, 1); b.inputs['Mortar Size'].default_value = 0.012; b.inputs['Brick Width'].default_value = 0.42; b.inputs['Row Height'].default_value = 0.11
    nt.links.new(cx.outputs[0], b.inputs['Vector']); big = _noise(nt, 0.25, 5)
    mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = 0.6; mr.inputs[4].default_value = 1.1; nt.links.new(big.outputs['Fac'], mr.inputs[0])
    mm = _mul(nt, b.outputs['Color'], mr.outputs[0]); nt.links.new(mm.outputs[0], pr.inputs['Base Color']); _bump(nt, pr, b.outputs['Fac'], 0.4, 0.02)
    return m

def mat_ground(name, cols, scale=0.03, rough=0.95, grass=None):
    m, nt, pr = _m(name); pr.inputs['Roughness'].default_value = rough
    a = _noise(nt, scale, 8, 0.65); col = _ramp(nt, cols, a.outputs['Fac']); last = col
    fine = _noise(nt, 1.6, 6, 0.7)
    mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = 0.78; mr.inputs[4].default_value = 1.08; nt.links.new(fine.outputs['Fac'], mr.inputs[0])
    last = _mul(nt, last.outputs[0], mr.outputs[0])
    if grass:
        gz = _noise(nt, scale * 2.3, 7, 0.7, st=(1, 1.3, 1)); r2 = _n(nt, 'ShaderNodeMapRange'); r2.inputs[1].default_value = 0.47; r2.inputs[2].default_value = 0.6
        nt.links.new(gz.outputs['Fac'], r2.inputs[0]); mx = _n(nt, 'ShaderNodeMixRGB'); nt.links.new(r2.outputs[0], mx.inputs[0]); nt.links.new(last.outputs[0], mx.inputs[1])
        gc = _ramp(nt, grass, fine.outputs['Fac']); nt.links.new(gc.outputs[0], mx.inputs[2]); last = mx
    nt.links.new(last.outputs[0], pr.inputs['Base Color']); _bump(nt, pr, fine.outputs['Fac'], 0.25, 0.1)
    return m

def mat_water(name, col=(0.035, 0.07, 0.055), ripple=0.35):
    m, nt, pr = _m(name); pr.inputs['Base Color'].default_value = (*col, 1); pr.inputs['Roughness'].default_value = 0.05
    try: pr.inputs['Specular IOR Level'].default_value = 0.8
    except Exception: pass
    n = _noise(nt, ripple, 4, 0.6, st=(1, 0.3, 1)); _bump(nt, pr, n.outputs['Fac'], 0.3, 0.5)
    big = _noise(nt, 0.006, 3, 0.5, st=(1, 0.25, 1)); mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = 0.03; mr.inputs[4].default_value = 0.22
    nt.links.new(big.outputs['Fac'], mr.inputs[0]); nt.links.new(mr.outputs[0], pr.inputs['Roughness'])
    return m

# palettes (linear RGB) picked by the stored tint; tile_export.LOOKS has the same (thatch there 1/0.78 lighter: x its texture)
PALETTE = {
    'lime': [(0.60, 0.555, 0.47), (0.59, 0.53, 0.42), (0.52, 0.49, 0.43), (0.58, 0.48, 0.40), (0.57, 0.50, 0.34), (0.45, 0.41, 0.34),   # white, cream,
             (0.38, 0.355, 0.30), (0.16, 0.145, 0.12)],                                    # grey, pink and yellow washes, dirty; streak, soot
    'mud': [(0.27, 0.18, 0.105), (0.36, 0.25, 0.14), (0.26, 0.20, 0.14), (0.40, 0.30, 0.19), (0.38, 0.26, 0.13), (0.31, 0.25, 0.17),
            (0.235, 0.175, 0.115), (0.10, 0.08, 0.06)],
    'thatch': [(0.10, 0.085, 0.06), (0.14, 0.12, 0.085), (0.19, 0.18, 0.13), (0.24, 0.20, 0.115), (0.30, 0.235, 0.115), (0.34, 0.26, 0.11)],   # old dark, grey
}                                                                                             # weathered .. fresh golden straw

def materials():
    M = {}
    M['mud'] = tinted('mud', PALETTE['mud'], n2=9, bump=0.5, cracks=4.5, var=(0.6, 1.1))
    M['street'] = mat_street()
    M['ochre'] = tinted('ochre', [(0.27, 0.065, 0.03), (0.33, 0.095, 0.045)], n2=9, bump=0.2, base_dirt=True)
    M['goods'] = tinted('goods', [(0.45, 0.33, 0.07), (0.40, 0.07, 0.03), (0.10, 0.20, 0.04), (0.50, 0.44, 0.33), (0.30, 0.14, 0.05), (0.55, 0.25, 0.04)], rough=0.9, n2=40, bump=0.5, base_dirt=False, var=(0.8, 1.1))
    M['thatch'] = tinted('thatch', [tuple(c * 0.78 for c in q) for q in PALETTE['thatch']], rough=0.95, n2=5, bump=0.7,
                         base_dirt=False, stripes=(4, 4, 30))
    M['timber'] = tinted('timber', [(0.085, 0.05, 0.03), (0.12, 0.075, 0.04), (0.07, 0.045, 0.03)], rough=0.7, n2=6, bump=0.4, base_dirt=False, stripes=(20, 20, 1.5))
    M['lime'] = tinted('lime', PALETTE['lime'], rough=0.8, n2=7, bump=0.25, var=(0.68, 1.05))
    M['brick'] = mat_brick()
    M['tile'] = tinted('tile', [(0.30, 0.12, 0.06), (0.36, 0.15, 0.075), (0.25, 0.105, 0.055), (0.33, 0.17, 0.10)], rough=0.7, n2=14, bump=0.45,
                       base_dirt=False, stripes=(1, 9, 1), var=(0.75, 1.08))                          # clay roof tiles (rows along the eaves)
    M['earthwork'] = tinted('earthwork', [(0.20, 0.155, 0.10), (0.25, 0.195, 0.125)], n1=0.15, n2=3, bump=0.5, base_dirt=False)
    M['cloth'] = tinted('cloth', [(0.45, 0.07, 0.03), (0.62, 0.30, 0.04), (0.60, 0.55, 0.42), (0.08, 0.10, 0.28), (0.50, 0.38, 0.08), (0.30, 0.03, 0.05)], rough=0.8, n2=30, bump=0.1, base_dirt=False, var=(0.85, 1.05))
    M['leaf'] = tinted('leaf', [(0.018, 0.045, 0.010), (0.03, 0.07, 0.014), (0.05, 0.085, 0.018), (0.024, 0.055, 0.016)], rough=0.9, n1=0.4, n2=2.2, bump=0.6, base_dirt=False, var=(0.55, 1.15))
    M['crop'] = tinted('crop', [(0.07, 0.17, 0.02), (0.36, 0.30, 0.05), (0.10, 0.20, 0.03), (0.17, 0.12, 0.07), (0.05, 0.13, 0.025), (0.40, 0.31, 0.07), (0.09, 0.19, 0.04)], rough=0.9, n1=0.08, n2=2.0, bump=0.4, base_dirt=False, stripes=(9, 0.4, 1))
    M['pot'] = tinted('pot', [(0.30, 0.12, 0.06), (0.16, 0.15, 0.15), (0.38, 0.20, 0.10)], rough=0.6, base_dirt=False, bump=0.05)
    M['people'] = tinted('people', [(0.62, 0.56, 0.44), (0.50, 0.10, 0.04), (0.60, 0.33, 0.05), (0.62, 0.58, 0.48), (0.10, 0.12, 0.30)], rough=0.8, base_dirt=False, bump=0.0, var=(0.9, 1.05))
    M['skin'] = tinted('skin', [(0.15, 0.078, 0.046), (0.19, 0.10, 0.06)], rough=0.6, base_dirt=False, bump=0.0, var=(0.9, 1.05))
    M['cow'] = tinted('cow', [(0.62, 0.58, 0.50), (0.25, 0.14, 0.08), (0.50, 0.45, 0.38), (0.10, 0.08, 0.07)], rough=0.8, base_dirt=False, bump=0.0, var=(0.85, 1.05))
    M['ground'] = mat_ground('ground', [(0.12, 0.105, 0.055), (0.17, 0.14, 0.075), (0.20, 0.17, 0.09)], 0.012, grass=[(0.05, 0.085, 0.022), (0.10, 0.125, 0.04)])
    M['yard'] = mat_ground('yard', [(0.19, 0.14, 0.085), (0.25, 0.19, 0.115), (0.21, 0.16, 0.10)], 0.05)
    M['road'] = mat_ground('road', [(0.27, 0.21, 0.135), (0.33, 0.265, 0.175), (0.29, 0.23, 0.15)], 0.08)
    M['sand'] = mat_ground('sand', [(0.36, 0.31, 0.22), (0.43, 0.375, 0.27)], 0.04)
    M['water'] = mat_water('water', (0.03, 0.05, 0.045)); M['moat'] = mat_water('moat', (0.03, 0.055, 0.03), 0.8)
    g, nt, pr = _m('gold'); pr.inputs['Base Color'].default_value = (0.83, 0.56, 0.18, 1); pr.inputs['Metallic'].default_value = 1; pr.inputs['Roughness'].default_value = 0.3; M['gold'] = g
    return M

# ---------------------------------------------------------------- buildings
def door(mb, fr, w, d, h=1.85, dw=0.95, x=0.0):
    mb.add('timber', *box(dw, 0.10, h, 0.0, x=x, y=-d / 2 - 0.02), frame=fr)
    mb.add('timber', *box(dw + 0.5, 0.16, 0.16, h, x=x, y=-d / 2 - 0.03), frame=fr)

def hut(mb, cx, cy, a, w, d, tint=None, roof=None):
    fr = (cx, cy, a); h = R.uniform(2.1, 2.7); t = R.random() if tint is None else tint
    mb.add('mud', *box(w, d, h, 0, taper=0.06), tint=t, frame=fr)
    rf = roof or R.choice(['gable', 'gable', 'hip']); rh = d * R.uniform(0.42, 0.6)
    ov = R.uniform(0.45, 0.75); rfn = gable if rf == 'gable' else hip; tt = R.random()
    mb.add('thatch', *rfn(w, d, rh, h, over=ov), tint=tt, frame=fr); wv = mb.add('thatch', *rfn(w, d, rh, h - 0.2, over=ov + 0.14), tint=tt, frame=fr)
    mb.eaves += [(wv[0], wv[1]), (wv[2], wv[3])] + ([(wv[3], wv[0]), (wv[1], wv[2])] if rf != 'gable' else [])
    mb.add('timber', *box(w + 2 * ov + 0.5, 0.12, 0.12, h + rh - 0.02), frame=fr)
    mb.add('earthwork', *box(w + 0.35, d + 0.35, 0.4, 0, taper=0.05), frame=fr)
    door(mb, fr, w, d, x=R.uniform(-w / 4, w / 4))
    if R.random() < 0.5: mb.add('timber', *box(0.6, 0.1, 0.5, 1.35, x=R.choice([-1, 1]) * w * 0.32, y=-d / 2 - 0.0), frame=fr)
    if R.random() < 0.6:  # veranda posts under the eave
        for px in (-w / 2 + 0.3, 0, w / 2 - 0.3): mb.add('timber', *box(0.14, 0.14, h - 0.2, 0, x=px, y=-d / 2 - 0.55), frame=fr)
    for i in range(R.randint(0, 3)): mb.add('pot', *cyl(R.uniform(0.2, 0.33), R.uniform(0.35, 0.6), 0, 8, x=R.uniform(-w / 2, w / 2), y=-d / 2 - R.uniform(0.5, 1.4), r2=0.14), frame=fr)

def round_hut(mb, cx, cy, r, tint=None):
    h = R.uniform(1.8, 2.3)
    mb.add('mud', *cyl(r, h, 0, 14, cx, cy, r2=r * 0.97, cap=False), tint=tint)
    mb.add('thatch', *cyl(r + 0.6, r * R.uniform(1.0, 1.35), h - 0.25, 14, cx, cy, r2=0.05, cap=False))
    a = R.uniform(0, 6.28); mb.add('timber', *box(0.9, 0.12, 1.6, 0, x=0, y=-r - 0.01), frame=(cx, cy, a))

def house2(mb, cx, cy, a, w, d, rich=False):
    """Two-storey town house: mud-plastered (or lime-washed) walls of mud brick on both floors, the floor beams showing
    only as a thin band and a row of beam ends, a timber veranda and balcony in front, barrel or gable roof (as on the
    Sanchi / Bharhut reliefs; no framed timber walls)."""
    fr = (cx, cy, a); h1 = R.uniform(2.8, 3.3); h2 = R.uniform(2.4, 2.8); wall = 'lime' if rich else 'mud'; t = R.random()
    mb.add(wall, *box(w, d, h1, 0, taper=0.05), tint=t, frame=fr)
    mb.add(wall, *box(w + 0.1, d + 0.1, 0.22, h1), tint=t, frame=fr)                   # plastered floor band
    mb.add(wall, *box(w - 0.5, d - 0.5, h2, h1 + 0.22), tint=t, frame=fr)
    for px in np.linspace(-w / 2 + 0.4, w / 2 - 0.4, max(3, int(w / 1.1))):                # beam ends under the band
        mb.add('timber', *box(0.16, 0.3, 0.16, h1 - 0.12, x=px, y=-d / 2 - 0.1), frame=fr)
    bz = h1 + 0.22; bd = 1.2                                                              # balcony
    mb.add('timber', *box(w * 0.8, bd, 0.14, bz - 0.14, y=-d / 2 - bd / 2), frame=fr)
    mb.add('timber', *box(w * 0.8, 0.08, 0.1, bz + 0.85, y=-d / 2 - bd + 0.05), frame=fr)
    for px in np.linspace(-w * 0.4, w * 0.4, max(4, int(w / 0.9))):
        mb.add('timber', *box(0.08, 0.08, 0.85, bz, x=px, y=-d / 2 - bd + 0.05), frame=fr)
        mb.add('timber', *box(0.12, 0.12, bz - 0.14, 0, x=px, y=-d / 2 - bd + 0.1), frame=fr) if abs(px) > w * 0.38 else None
    for px in (-w * 0.22, w * 0.22): mb.add('timber', *box(0.9, 0.1, 1.5, bz + 0.4, x=px, y=-d / 2 + 0.22), frame=fr)   # upper windows / shutters
    z = h1 + h2 + 0.22
    if R.random() < (0.75 if rich else 0.4):
        mb.add('thatch' if not rich else 'timber', *barrel(w + 0.8, d + 0.6, d * 0.42, z - 0.1, 10), frame=fr)
        if rich:
            for px in (-w / 3, 0, w / 3): mb.add('gold', *cone(0.16, 0.7, z + d * 0.42 - 0.12, 8, x=px), frame=fr)
    else:
        tt = R.random(); mb.add('thatch', *gable(w - 0.5, d - 0.5, d * 0.45, z, over=0.8), tint=tt, frame=fr); wv = mb.add('thatch', *gable(w - 0.5, d - 0.5, d * 0.45, z - 0.22, over=0.95), tint=tt, frame=fr); mb.eaves += [(wv[0], wv[1]), (wv[2], wv[3])]
    mb.add('earthwork' if not rich else 'brick', *box(w + 0.4, d + 0.4, 0.45, 0, taper=0.05), frame=fr)
    door(mb, fr, w, d, h=2.0, dw=1.1)

def stall(mb, cx, cy, a, w=3.2, d=2.4):
    fr = (cx, cy, a); t = R.random()
    for px in (-w / 2, w / 2):
        mb.add('timber', *cyl(0.06, 2.55, 0, 6, px, d / 2), frame=fr); mb.add('timber', *cyl(0.06, 2.0, 0, 6, px, -d / 2), frame=fr)
    mb.add('timber', *box(w + 0.3, 0.07, 0.07, 2.5, y=d / 2), frame=fr); mb.add('timber', *box(w + 0.3, 0.07, 0.07, 1.95, y=-d / 2), frame=fr)
    n = 5; v = []; f = []                                             # sagging cloth awning
    for i in range(n + 1):
        u = i / n; y = -d / 2 - 0.35 + u * (d + 0.5); z = 1.93 + u * 0.6 - 0.16 * math.sin(math.pi * u)
        v += [(-w / 2 - 0.25, y, z + R.uniform(-0.02, 0.02)), (0, y, z - 0.07), (w / 2 + 0.25, y, z + R.uniform(-0.02, 0.02))]
    for i in range(n):
        for j in range(2): k = i * 3 + j; f += [(k, k + 1, k + 4, k + 3), (k + 3, k + 4, k + 1, k)]
    mb.add('cloth', v, f, tint=t, frame=fr)
    mb.add('timber', *box(w - 0.3, 1.1, 0.45, 0, y=0.15), frame=fr); mb.add('thatch', *box(w - 0.2, 1.2, 0.04, 0.45, y=0.15), frame=fr)   # low platform with a mat
    for i in range(R.randint(4, 7)):
        x = R.uniform(-w / 2 + 0.4, w / 2 - 0.4); y = R.uniform(-0.25, 0.55); k = R.random()
        if k < 0.45:                                                  # basket with a heap of grain, spice or fruit
            r = R.uniform(0.2, 0.3); mb.add('thatch', *cyl(r * 0.8, 0.18, 0.49, 10, x, y, r2=r), tint=0.9, frame=fr); mb.add('goods', *blob(r * 0.92, x, y, 0.66, sq=0.45, jit=0.08), frame=fr)
        elif k < 0.8: r = R.uniform(0.13, 0.22); mb.add('pot', *cyl(r * 0.6, r * 1.3, 0.49, 10, x, y, r2=r), frame=fr); mb.add('pot', *cyl(r, r * 0.7, 0.49 + r * 1.3, 10, x, y, r2=r * 0.5), frame=fr)
        else: mb.add('cloth', *box(0.5, 0.35, R.uniform(0.1, 0.3), 0.49, x=x, y=y), frame=fr)
    for i in range(R.randint(0, 2)):                                  # sacks and big jars on the ground in front
        x = R.uniform(-w / 2, w / 2); mb.add('goods', *blob(0.3, x, -0.75, 0.22, sq=0.75, jit=0.05), tint=0.6, frame=fr)
    if R.random() < 0.5: mb.add('cloth', *box(0.04, 0.6, 0.9, 1.0, x=R.choice([-1, 1]) * (w / 2 - 0.1), y=-d / 2), frame=fr)   # hanging cloth

def tree(mb, x, y, s=1.0, kind=None):
    if mb.trees is not None:
        mb.trees.append((x, y, s, R.random(), R.random())); return
    h = R.uniform(2.2, 3.6) * s; r = R.uniform(3.0, 5.0) * s; t = R.random()
    mb.add('timber', *cyl(0.38 * s, h + 0.8, 0, 7, x, y, r2=0.24 * s), tint=0.5)
    for i in range(R.randint(6, 9)):
        a = R.uniform(0, 6.28); rr = R.uniform(0, r * 0.75)
        mb.add('leaf', *blob(R.uniform(0.45, 0.8) * r, x + rr * math.cos(a), y + rr * math.sin(a), h + r * 0.45 + R.uniform(-0.25, 0.5) * r * 0.5, sq=R.uniform(0.55, 0.8), jit=0.3), tint=min(1, max(0, t + R.uniform(-0.2, 0.2))))

def person(mb, x, y, s=1.0):
    a = R.uniform(0, 6.28); t = R.random()
    mb.add('people', *cyl(0.2 * s, 0.85 * s, 0, 6, x, y, r2=0.13 * s), tint=t)                     # dhoti
    mb.add('skin', *cyl(0.17 * s, 0.6 * s, 0.85 * s, 6, x, y, r2=0.19 * s), tint=t)                # torso
    mb.add('skin', *blob(0.12 * s, x, y, 1.6 * s, jit=0.0), tint=t)
    if R.random() < 0.5: mb.add('people', *blob(0.13 * s, x, y, 1.68 * s, sq=0.7, jit=0.0), tint=R.random())  # turban

def cow(mb, x, y):
    a = R.uniform(0, 6.28); fr = (x, y, a); t = R.random()
    mb.add('cow', *box(1.5, 0.55, 0.65, 0.65, taper=0.05), tint=t, frame=fr); mb.add('cow', *box(0.45, 0.3, 0.4, 0.95, x=0.9), tint=t, frame=fr)
    for px in (-0.6, 0.6):
        for py in (-0.2, 0.2): mb.add('cow', *box(0.12, 0.12, 0.65, 0, x=px, y=py), tint=t, frame=fr)

def cart(mb, x, y, a):
    fr = (x, y, a); mb.add('timber', *box(2.4, 1.3, 0.12, 0.75), frame=fr); mb.add('timber', *box(2.4, 0.06, 0.45, 0.87, y=0.62), frame=fr); mb.add('timber', *box(2.4, 0.06, 0.45, 0.87, y=-0.62), frame=fr)
    mb.add('timber', *box(2.2, 0.08, 0.08, 0.72, x=2.2), frame=fr)
    c, s = math.cos(a), math.sin(a)
    for sy in (-0.75, 0.75):
        v, f = cyl(0.7, 0.08, 0, 14); v = [(vx, vz - 0.04 + sy, vy + 0.7) for vx, vy, vz in v]; mb.add('timber', v, f, frame=fr)
    if R.random() < 0.7: mb.add(R.choice(['crop', 'pot', 'cloth']), *box(1.8, 1.0, R.uniform(0.3, 0.7), 0.87, taper=0.15), frame=fr)

def boat(mb, x, y, a, L=7.0):
    fr = (x, y, a); w = 1.5
    v = [(-L / 2, 0, 0.5), (-L / 4, -w / 2, 0.35), (L / 4, -w / 2, 0.35), (L / 2, 0, 0.55), (L / 4, w / 2, 0.35), (-L / 4, w / 2, 0.35), (-L / 4, 0, -0.1), (L / 4, 0, -0.1)]
    mb.add('timber', [(a_, b_, c_ + 0.1) for a_, b_, c_ in v], [(0, 1, 6), (1, 2, 7, 6), (2, 3, 7), (3, 4, 7), (4, 5, 6, 7), (5, 0, 6), (0, 5, 4, 3, 2, 1)], frame=fr)

# ---------------------------------------------------------------- walls, gates
# Sizes the town layout (tile_build.settlement_plan) needs so walls meet gatehouses and corners without gaps.
# tile_build keeps its own copies (it runs without Blender / numpy); tests/test_world.py checks they match.
GATE_OPENING = 6.5                                  # clear width of a gate passage
WALL_BASE = 13.0                                    # rampart width at the ground (wall_run base)
GATE_TUCK = 1.0                                     # a wall beside a gate ends this far inside the gate tower
def gate_half_width(opening=GATE_OPENING):
    """Half the width of gate()'s footprint along the wall: the outer faces of its towers at the ground."""
    return opening / 2 + 8.0

def wall_run(mb, p0, p1, H=7.0, base=WALL_BASE, top=4.5):
    """Rampart: earthen bank faced with brick, timber breastwork with merlons on top."""
    (xa, ya), (xb, yb) = p0, p1; L = math.hypot(xb - xa, yb - ya); a = math.atan2(yb - ya, xb - xa); fr = ((xa + xb) / 2, (ya + yb) / 2, a)
    b, t = base / 2, top / 2
    v = [(-L / 2, -b, 0), (L / 2, -b, 0), (L / 2, b, 0), (-L / 2, b, 0), (-L / 2, -t - 0.6, H), (L / 2, -t - 0.6, H), (L / 2, t, H), (-L / 2, t, H)]
    mb.add('brick', v, [(0, 1, 5, 4)], frame=fr); mb.add('earthwork', v, [(2, 3, 7, 6), (4, 5, 6, 7), (1, 2, 6, 5), (3, 0, 4, 7)], frame=fr)
    mb.add('timber', *box(L, 0.3, 1.0, H, y=-t - 0.45), frame=fr)
    n = int(L / 2.4)
    for i in range(n): mb.add('timber', *box(1.2, 0.3, 0.75, H + 1.0, x=-L / 2 + (i + 0.5) * L / n, y=-t - 0.45), frame=fr)

def tower(mb, x, y, a, w=6.0, H=11.5, roof='barrel'):
    fr = (x, y, a)
    mb.add('brick', *box(w, w, 7.5, 0, taper=0.5), frame=fr); mb.add('timber', *box(w - 0.6, w - 0.6, H - 7.5, 7.5), frame=fr)
    mb.add('timber', *box(w + 0.8, w + 0.8, 0.25, H - 2.4), frame=fr)
    for px in (-w / 2 - 0.3, w / 2 + 0.3):
        for py in (-w / 2 - 0.3, w / 2 + 0.3): mb.add('timber', *box(0.2, 0.2, 2.4, H - 2.4, x=px, y=py), frame=fr)
    mb.add('thatch', *(barrel(w + 2.0, w + 1.6, 2.4, H, 8) if roof == 'barrel' else hip(w, w, 2.6, H, 1.0)), frame=fr)

def gate(mb, x, y, a, opening=GATE_OPENING, bridge=False):
    """Gatehouse: two brick-and-timber towers, a chamber over the passage with a barrel roof, torana in front; with
    bridge=True (only where a moat is built, as in fortifications) a bridge over the moat."""
    fr = (x, y, a)
    for sx in (-1, 1):
        mb.add('brick', *box(8, 15, 9.0, 0, taper=0.6, x=sx * (opening / 2 + 4)), frame=fr)
        mb.add('lime', *box(7, 13.5, 4.2, 9.0, x=sx * (opening / 2 + 4)), frame=fr)
        mb.add('timber', *box(8.2, 14.6, 0.3, 13.2, x=sx * (opening / 2 + 4)), frame=fr)
        mb.add('timber', *barrel(14.5, 8.6, 3.2, 13.5, 10), frame=(x + sx * (opening / 2 + 4) * math.cos(a), y + sx * (opening / 2 + 4) * math.sin(a), a + math.pi / 2))
        for k in (-4.5, 0, 4.5): mb.add('gold', *cone(0.22, 1.0, 16.5, 8, x=sx * (opening / 2 + 4), y=k), frame=fr)
        for k in np.linspace(-5.5, 5.5, 5): mb.add('timber', *box(0.9, 0.12, 1.5, 10.3, x=sx * (opening / 2 + 4), y=k) if False else box(0.12, 1.0, 1.6, 10.2, x=sx * (opening / 2 + 0.45), y=k), frame=fr)
        mb.add('timber', *box(0.25, 3.3, 5.6, 0, x=sx * (opening / 2 - 0.2), y=-4.5), frame=fr)                 # open door leaves
    mb.add('timber', *box(opening + 1, 13, 0.5, 6.2), frame=fr); mb.add('lime', *box(opening + 1, 11, 3.6, 6.7), frame=fr)
    mb.add('timber', *barrel(opening + 3, 12, 2.6, 10.3, 10), frame=fr)
    # torana: two posts and three slightly bowed beams (as on the Sanchi gateways, which copy timber originals)
    for sx in (-1, 1): mb.add('timber', *box(0.55, 0.55, 8.2, 0, x=sx * (opening / 2 + 0.6), y=-13), frame=fr)
    for k, z in enumerate((5.4, 6.6, 7.8)):
        mb.add('timber', *box(opening + 4.2 - k * 0.5, 0.45, 0.42, z, y=-13), frame=fr)
        for sx in (-1, 1): mb.add('timber', *box(0.9, 0.5, 0.5, z + 0.08, x=sx * (opening / 2 + 2.3 - k * 0.25), y=-13), frame=fr)
    mb.add('gold', *cyl(0.5, 0.12, 8.5, 12, y=-13), frame=fr)
    if not bridge: return
    mb.add('timber', *box(opening + 1.5, 24, 0.35, 0.25, y=-21), frame=fr)                                    # bridge deck
    for k in np.linspace(-31, -11, 8):
        for sx in (-1, 1): mb.add('timber', *box(0.22, 0.22, 1.5, -0.6, x=sx * (opening / 2 + 0.6), y=k), frame=fr)
    for sx in (-1, 1): mb.add('timber', *box(0.12, 22, 0.12, 0.9, x=sx * (opening / 2 + 0.6), y=-21), frame=fr)

def fortifications(mb):
    C = CITY; x0, x1, y0, y1 = C['x0'], C['x1'], C['y0'], C['y1']; g = gate_half_width() - GATE_TUCK   # walls run into the gate towers
    e = WALL_BASE / 2                                                                    # and past each corner, under its tower
    gates = [((x0 + x1) / 2, y0, 0.0), (x1, 0.0, math.pi / 2), (140.0, y1, math.pi), (x0, 0.0, -math.pi / 2)]
    sides = [((x0, y0), (x1, y0), gates[0]), ((x1, y0), (x1, y1), gates[1]), ((x1, y1), (x0, y1), gates[2]), ((x0, y1), (x0, y0), gates[3])]
    for (pa, pb, gt) in sides:
        ux, uy = (pb[0] - pa[0]), (pb[1] - pa[1]); L = math.hypot(ux, uy); ux /= L; uy /= L
        tg = (gt[0] - pa[0]) * ux + (gt[1] - pa[1]) * uy
        for s0, s1 in ((-e, tg - g), (tg + g, L + e)):
            wall_run(mb, (pa[0] + ux * s0, pa[1] + uy * s0), (pa[0] + ux * s1, pa[1] + uy * s1))
            s0, s1 = max(s0, 0), min(s1, L); n = max(1, int((s1 - s0) / 55))
            for i in range(1, n + 1):
                s = s0 + (s1 - s0) * i / (n + 1); tower(mb, pa[0] + ux * s + uy * 2.5, pa[1] + uy * s - ux * 2.5, math.atan2(uy, ux), roof=R.choice(['barrel', 'hip']))
        gate(mb, *gt, bridge=True)
    for cx, cy in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)): tower(mb, cx, cy, 0, w=WALL_BASE + 1, H=13, roof='hip')   # hides where the walls cross
    m = 9; W = 16   # moat ring (water) and its outer bank
    for k_, (ax, ay, bx, by) in enumerate(((x0 - m - W, y0 - m - W, x1 + m + W, y0 - m), (x0 - m - W, y1 + m, x1 + m + W, y1 + m + W), (x0 - m - W, y0 - m, x0 - m, y1 + m), (x1 + m, y0 - m, x1 + m + W, y1 + m))):
        zs = 0.012 + 0.003 * k_
        mb.add('sand', [(ax - 3, ay - 3, zs), (bx + 3, ay - 3, zs), (bx + 3, by + 3, zs), (ax - 3, by + 3, zs)], [(0, 1, 2, 3)])
        mb.add('moat', [(ax, ay, 0.04), (bx, ay, 0.04), (bx, by, 0.04), (ax, by, 0.04)], [(0, 1, 2, 3)])
    return gates

# ---------------------------------------------------------------- town houses (tile_build.lot_plan says which, where and how)
def gable_open(w, d, h, z0, over=0.5, drop=0.25):
    """Gable roof without end triangles (the gable walls are built in the wall material): two slopes and the soffit."""
    a, b = w / 2 + over, d / 2 + over
    v = [(-a, -b, z0 - drop), (a, -b, z0 - drop), (a, b, z0 - drop), (-a, b, z0 - drop), (-a, 0, z0 + h), (a, 0, z0 + h)]
    return v, [(0, 1, 5, 4), (2, 3, 4, 5), (3, 2, 1, 0)]

def gable_ends(w, d, h, z0, over=0.5, drop=0.25, inset=0.04):
    """The two plastered gable walls under gable_open(w, d, h, z0, over, drop): pentagons at x = -w/2 and w/2."""
    b = d / 2 + over; zr = z0 + h - (h + drop) * (d / 2) / b - inset; a = w / 2; v = []; f = []
    for sx in (-1, 1):
        n = len(v); v += [(sx * a, -d / 2, z0), (sx * a, d / 2, z0), (sx * a, d / 2, zr), (sx * a, 0, z0 + h - inset), (sx * a, -d / 2, zr)]
        f.append(tuple(n + i for i in ((0, 4, 3, 2, 1) if sx < 0 else (0, 1, 2, 3, 4))))
    return v, f

def turn90(vf):
    """Turns local corners a quarter turn about z (x, y) -> (-y, x): a roof made along x then runs along y."""
    v, f = vf; return [(-y, x, z) for x, y, z in v], f

def slope(w, y0, y1, z0, z1, th=0.12, x=0.0):
    """Sloping plate (lean-to roof, awning board) from (y0, z0) to (y1, z1), w wide, th thick."""
    a = w / 2
    v = [(x - a, y0, z0), (x + a, y0, z0), (x + a, y1, z1), (x - a, y1, z1), (x - a, y0, z0 + th), (x + a, y0, z0 + th), (x + a, y1, z1 + th), (x - a, y1, z1 + th)]
    f = [(0, 3, 2, 1), (4, 5, 6, 7), (2, 3, 7, 6)]                                    # under, top, low edge (outward when y1 > y0)
    return v, (f if y1 > y0 else [tuple(reversed(q)) for q in f])

def thatch_tint(age, r):
    """Thatch colour by age (0 new .. 1 old): fresh golden straw, grey weathered, dark old (PALETTE['thatch']); five
    shades, each the middle of a TINT_LEVELS step (so roofs of one shade and size class share one mesh in the export)."""
    k = (7 if r < 0.6 else 5) if age < 0.35 else ((3 if r < 0.5 else 2) if age < 0.72 else (0 if r < 0.6 else 1))
    return (k + 0.5) / TINT_LEVELS

def sagged(w, d, h, z0, over=0.5, drop=0.25, sag=0.2, hip_=False):
    """gable / hip (w x d, ridge h over z0) whose ridge and eaves sag in the middle (old thatch over tired rafters)."""
    a, b = w / 2 + over, d / 2 + over; r = a * HIP_RIDGE if hip_ else a; ze = z0 - drop
    v = [(-a, -b, ze), (0, -b, ze - sag * 0.45), (a, -b, ze), (a, b, ze), (0, b, ze - sag * 0.45), (-a, b, ze), (-r, 0, z0 + h), (0, 0, z0 + h - sag), (r, 0, z0 + h)]
    return v, [(0, 1, 7, 6), (1, 2, 8, 7), (3, 4, 7, 8), (4, 5, 6, 7), (5, 0, 6), (2, 3, 8), (5, 4, 1, 0), (4, 3, 2, 1)]

HIP_RIDGE = 0.4                # a town house's hip roof: its ridge is this share of its length (one shape for all, scaled)
def hip_c(w, d, h, z0, over=0.5, drop=0.25):
    """hip() with the ridge HIP_RIDGE of the roof's length."""
    a, b = w / 2 + over, d / 2 + over; r = a * HIP_RIDGE
    v = [(-a, -b, z0 - drop), (a, -b, z0 - drop), (a, b, z0 - drop), (-a, b, z0 - drop), (-r, 0, z0 + h), (r, 0, z0 + h)]
    return v, [(0, 1, 5, 4), (2, 3, 4, 5), (3, 0, 4), (1, 2, 5), (3, 2, 1, 0)]

def _roof(mb, fr, S, w, d, z, wall, t):
    """The roof of a townhouse on walls w x d whose top is at z (see tile_build.lot_plan for the kinds)."""
    rf = S.get('roof', 'thatch_gable'); tt = R.random(); age = S.get('age', 0.5)
    if rf.startswith('thatch') or rf == 'barrel': tt = thatch_tint(age, tt)
    else: tt = (int(tt * 4) * 2 + 0.5) / TINT_LEVELS                                  # (clay tiles: four shades)
    if rf in ('thatch_gable', 'thatch_hip'):
        rh = d * R.uniform(0.38, 0.62); ov = R.uniform(0.5, 0.8); fn = gable if rf == 'thatch_gable' else hip_c
        sag = (rh + 0.25) * (0.05 if R.random() < 0.5 else 0.085) if age > 0.72 and w > 3.5 else 0.0   # (a share of the height: one shape)
        if sag > 0.04: fn = lambda w_, d_, h_, z_, over=0.5, sg=sag, hp=rf == 'thatch_hip': sagged(w_, d_, h_, z_, over=over, sag=sg, hip_=hp)
        mb.add('thatch', *fn(w, d, rh, z, over=ov), tint=tt, frame=fr)
        if S.get('row') == 'front':                                                   # thick eaves and a ridge pole where people look up at them
            rl = w + 2 * ov + 0.3 if rf == 'thatch_gable' else 2 * (w / 2 + ov) * HIP_RIDGE + 0.3   # (a hip's ridge is short)
            if sag <= 0.04 and rf == 'thatch_gable': mb.add('thatch', *fn(w, d, rh, z - 0.2, over=ov + 0.14), tint=tt, frame=fr)   # (a thick eave)
            if sag <= 0.04: mb.add('timber', *box(rl, 0.13, 0.13, z + rh - 0.03), frame=fr)
            else:                                                                     # the ridge pole bends with it
                for sx in (-1, 1): mb.add('timber', *box(rl / 2, 0.13, 0.13, z + rh - 0.03 - sag / 2, x=sx * rl / 4), frame=fr)
    elif rf == 'thatch_end':                                                          # ridge at right angles to the street: a gable end faces it
        rh = w * R.uniform(0.45, 0.58); ov = R.uniform(0.5, 0.75)
        mb.add('thatch', *turn90(gable_open(d, w, rh, z, over=ov)), tint=tt, frame=fr); mb.add('thatch', *turn90(gable_open(d, w, rh, z - 0.18, over=ov + 0.12)), tint=tt, frame=fr)
        mb.add(wall, *turn90(gable_ends(d, w, rh, z, over=ov)), tint=t, frame=fr)
        mb.add('timber', *box(0.13, d + 2 * ov + 0.3, 0.13, z + rh - 0.03), frame=fr)
        mb.add('timber', *box(0.5, 0.08, 0.6, z + 0.5, y=-d / 2 - 0.03), frame=fr)                                 # gable vent
    elif rf in ('tile_gable', 'tile_hip'):                                            # clay tiles: lower pitch, a ridge of round tiles
        rh = d * R.uniform(0.24, 0.32); ov = R.uniform(0.45, 0.6)
        if rf == 'tile_gable':
            mb.add('tile', *gable_open(w, d, rh, z, over=ov, drop=0.15), tint=tt, frame=fr)
            mb.add(wall, *gable_ends(w, d, rh, z, over=ov, drop=0.15), tint=t, frame=fr); rl = w + 2 * ov
        else:
            mb.add('tile', *hip_c(w, d, rh, z, over=ov, drop=0.15), tint=tt, frame=fr)
            rl = 2 * (w / 2 + ov) * HIP_RIDGE
        mb.add('tile', *box(rl + 0.1, 0.26, 0.16, z + rh - 0.06), tint=tt, frame=fr)
        if R.random() < 0.5:
            for sx in (-1, 1): mb.add('pot', *cone(0.13, 0.45, z + rh + 0.08, 6, x=sx * rl / 2), frame=fr)                # clay finials
    elif rf == 'barrel':                                                              # wagon roof of the Sanchi / Bharhut reliefs
        hk = d * R.uniform(0.38, 0.46); rich = S.get('wall') == 'lime'
        mb.add('timber' if rich else 'thatch', *barrel(w + 0.7, d + 0.6, hk, z - 0.1, 10), tint=tt, frame=fr)
        mb.add('timber', *box(w + 0.9, 0.16, 0.16, z + hk - 0.18), frame=fr)
        if rich:
            for px in (-w / 3, 0, w / 3): mb.add('gold', *cone(0.14, 0.6, z + hk - 0.15, 6, x=px), frame=fr)
    else:                                                                             # terrace: flat roof, parapet, a pavilion at the back
        mb.add(wall, *box(w + 0.1, d + 0.1, 0.18, z), tint=t, frame=fr)
        for (bw, bd_, px, py) in ((w + 0.1, 0.22, 0, -d / 2 + 0.06), (w + 0.1, 0.22, 0, d / 2 - 0.06), (0.22, d - 0.3, -w / 2 + 0.06, 0), (0.22, d - 0.3, w / 2 - 0.06, 0)):
            mb.add(wall, *box(bw, bd_, 0.65, z + 0.18, x=px, y=py, top=True), tint=t, frame=fr)
        pw, pd = min(w - 1.2, R.uniform(2.8, 4.0)), min(d * 0.5, 3.2); py = d / 2 - pd / 2 - 0.5; px = R.uniform(-1, 1) * max(0.0, w - pw - 1.2) / 2
        mb.add('lime', *box(pw, pd, 2.1, z + 0.18, x=px, y=py, top=False), tint=t, frame=fr)
        mb.add('timber', *barrel(pw + 0.6, pd + 0.5, pd * 0.45, z + 2.2, 8, x=px, y=py), frame=fr)
        mb.add('timber', *box(0.9, 0.08, 1.3, z + 0.3, x=px, y=py - pd / 2 - 0.03), frame=fr)
        mb.add('cloth', *box(0.05, 0.05, 2.2, z + 0.8, x=w / 2 - 0.4, y=-d / 2 + 0.4), tint=R.random(), frame=fr)              # flag pole

GROUND = None                 # tile_build sets this to the ground height (tile metres) while it builds a tile: houses then stand level

def level_on(mb, cx, cy, a, pts):
    """Sets the house at (cx, cy, a) level: mb.level = the highest ground under its local footprint points pts; returns
    how far the ground falls below that (the plinth or footing reaches down so far)."""
    if GROUND is None: mb.level = None; return 0.0
    c, s_ = math.cos(a), math.sin(a); z = [GROUND(cx + x * c - y * s_, cy + x * s_ + y * c) for x, y in pts]
    mb.level = max(z); return max(z) - min(z)

def frame_ring(w, h, z0, t=0.13, dep=0.12, sill=True):
    """Door or window surround of an opening w x h (bottom at z0) in a wall face at y = 0 (front to -y): the frame stands
    dep proud of the wall, and its reveal (jambs, head, sill) runs back to the wall, so the leaf inside looks set in.
    The frame is t wide for an opening of 1.1 x 2.0 m and scales with the opening (every frame the same shape)."""
    tx, tz = t * w / 1.1, t * h / 2.0
    a, A, top = w / 2, w / 2 + tx, z0 + h; zb, T = z0 - (tz if sill else 0.0), top + tz
    v = [(-A, -dep, zb), (A, -dep, zb), (A, -dep, T), (-A, -dep, T), (-a, -dep, z0), (a, -dep, z0), (a, -dep, top), (-a, -dep, top),
         (-a, 0.0, z0), (a, 0.0, z0), (a, 0.0, top), (-a, 0.0, top)]
    f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 8, 11, 7), (9, 5, 6, 10), (11, 10, 6, 7)] + ([(4, 5, 9, 8)] if sill else [])
    return v, f

def _clip(poly, x0, z0, x1, z1):
    """Sutherland-Hodgman: a convex polygon [(x, z)] clipped to the rectangle."""
    for ax, lim, keep in ((0, x0, 1), (0, x1, -1), (1, z0, 1), (1, z1, -1)):
        out = []
        for i in range(len(poly)):
            p, q = poly[i], poly[(i + 1) % len(poly)]; pin, qin = (p[ax] - lim) * keep >= 0, (q[ax] - lim) * keep >= 0
            if pin: out.append(p)
            if pin != qin:
                u = (lim - p[ax]) / (q[ax] - p[ax]); out.append((p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u))
        poly = out
        if len(poly) < 3: return []
    return poly

def jali(w, h, z0=0.0, y=0.0, n=7, bar=0.032, w0=1.1, h0=0.53):
    """Lattice screen (jali) w x h in the plane y facing -y: two sets of n - 1 diagonal bars crossing, clipped to the
    panel; made at w0 x h0 and stretched to w x h, so every panel is the same shape (a shared mesh in the export)."""
    sx_, sz_ = w / w0, h / h0; w, h = w0, h0
    v, f = [], []; bh = bar * 0.71
    for dr in (1, -1):
        for k in range(1, n):
            c = -h + (w + h) * k / n if dr > 0 else (w + h) * k / n
            if dr > 0: poly = [(c - 1 - bh, -1.0), (c - 1 + bh, -1.0), (c + h + 1 + bh, h + 1), (c + h + 1 - bh, h + 1)]
            else: poly = [(c + 1 - bh, -1.0), (c + 1 + bh, -1.0), (c - h - 1 + bh, h + 1), (c - h - 1 - bh, h + 1)]
            poly = _clip(poly, 0.0, 0.0, w, h)
            if not poly: continue
            ar = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))
            if ar < 0: poly = poly[::-1]                                              # counter-clockwise seen from the front
            n0 = len(v); v += [((px - w / 2) * sx_, y - (0.006 if dr < 0 else 0.0), z0 + pz * sz_) for px, pz in poly]; f.append(tuple(range(n0, n0 + len(poly))))
    return v, f

def _wface(pts, yof, back=False, out=0.012):
    """Corners [(x, z)] of a patch on a wall face (yof(z): the face's y at height z, front to -y) standing out of it;
    back: on the back face (the corners turned half round, so the patch faces +y)."""
    v = [(x, yof(z) - out, z) for x, z in pts]
    if back: v = [(-x, -y, z) for x, y, z in v]
    return v, [tuple(range(len(v)))]

def weather(mb, fr, S, wall, u, w, d, z0, zt, yof, door=None, back_too=True, streaks=True, front_too=True):
    """Weathering on a wall from z0 to zt (yof: the front face's y at a height): rain streaks down from the eaves,
    soot over the door (door = (x, width, top)), soot of a cooking fire up the back wall, and patched plaster (bare mud
    brick where lime has fallen off, fresh mud on mud plaster).  Old and poor houses get more of it."""
    if wall not in WSCALE: return
    age = S.get('age', 0.5); su = STREAK_U[wall]; Rw = random.Random(int(S.get('tint', 0.5) * 1e6) + int(w * 1000))
    for k in range(1 + (1 if age > 0.55 and w > 5.0 else 0)):                         # rain streaks under the eaves
        if w < 2.5 or not streaks: break
        x = Rw.uniform(-w / 2 + 0.6, w / 2 - 0.6); sw = Rw.uniform(0.25, 0.7) * (1 + age); L = Rw.uniform(0.5, 1.4) * (0.6 + age)
        zb = max(z0 + 0.3, zt - L); e = 0.02
        for bk in [b_ for b_ in (False, True) if (b_ and not front_too) or (not b_ and front_too)]:   # (one face: the street's)
            vv, ff = _wface([(x - sw * 0.25, zb), (x + sw * 0.25, zb), (x + sw / 2, zt - e), (x - sw / 2, zt - e)], yof, bk)
            mb.add(wall, vv, ff, frame=fr, vt=[u, u, su, su])
    if door and Rw.random() < 0.3 + 0.5 * age:                                        # soot over the door (a lamp, the smoke of the hearth)
        x, dw_, top = door; zs = top + 0.02; zt2 = min(zt - 0.05, zs + Rw.uniform(0.7, 1.3))
        if zt2 - zs > 0.3:
            vv, ff = _wface([(x - dw_ / 2, zs), (x + dw_ / 2, zs), (x + dw_ / 2 + 0.35, zt2 - 0.15), (x, zt2), (x - dw_ / 2 - 0.35, zt2 - 0.15)], yof)
            mb.add(wall, vv, ff, frame=fr, vt=[1.0, 1.0, u, u, u])
    if back_too and Rw.random() < 0.35 + 0.3 * age and w > 3.0:                       # a cooking fire against the back wall
        x = Rw.uniform(-w / 2 + 0.9, w / 2 - 0.9); zt2 = min(zt - 0.05, z0 + Rw.uniform(1.6, 2.3))
        vv, ff = _wface([(x - 0.35, z0 + 0.15), (x + 0.35, z0 + 0.15), (x + 0.75, zt2 - 0.3), (x, zt2), (x - 0.75, zt2 - 0.3)], yof, back=True)
        mb.add(wall, vv, ff, frame=fr, vt=[1.0, 1.0, u, u, u])
    if wall in ('lime', 'mud') and Rw.random() < 0.25 + 0.6 * age:                    # patched plaster
        for k in range(1 + (Rw.random() < age * 0.6)):
            x = Rw.uniform(-w / 2 + 0.5, w / 2 - 0.5); z = z0 + Rw.uniform(0.25, min(1.6, zt - z0 - 0.6)); pw, ph = Rw.uniform(0.35, 0.9), Rw.uniform(0.25, 0.6)
            pts = [(x - pw / 2, z), (x + pw * Rw.uniform(0.2, 0.5), z - ph * 0.1), (x + pw / 2, z + ph * 0.45), (x + pw * 0.15, z + ph), (x - pw * 0.4, z + ph * 0.8)]
            bk = Rw.random() < 0.4 or not front_too; vv, ff = _wface(pts, yof, bk, out=0.008)
            if wall == 'lime': mb.add('brick', vv, ff, frame=fr, tint=Rw.random())
            else: mb.add('mud', vv, ff, frame=fr, vt=[wall_u('mud', Rw.choice((0.6, 0.8, 1.0)))] * len(vv))

def townhouse(mb, cx, cy, a, w, d, S=None):
    """Town house of mud brick and timber (front towards local -Y): one or two storeys on a plinth, lime or mud plaster or
    bare mud brick, an ochre plinth band, framed doors and shuttered or latticed windows set in the wall, veranda posts or
    a balcony with a jali screen, an open shop front with a counter, a thatch (fresh, weathered or old and sagging),
    clay tile, barrel or terrace roof, rain streaks, soot and patched plaster.  It stands level: on a slope its plinth
    (or a footing) reaches down to the ground.  S: a tile_build.lot_plan house (storeys, wall, roof, porch, shop,
    balcony, dado, plinth, h1, h2, tint, age)."""
    S = S or {}; fr = (cx, cy, a); wall = S.get('wall', 'mud'); st = S.get('storeys', 1); u = wall_u(wall, S.get('tint', R.random()))
    t = u / WSCALE.get(wall, 1.0)                                                     # (the builder tint whose stored value is u)
    pl = S.get('plinth', 0.35); h1 = S.get('h1', 2.7); h2 = S.get('h2', 2.5); p = S.get('porch', 0.0); shop = S.get('shop', False)
    front = S.get('row', 'front') == 'front'; drop = level_on(mb, cx, cy, a, [(-w / 2 - 0.3, -d / 2 - p - 0.2), (w / 2 + 0.3, -d / 2 - p - 0.2), (w / 2 + 0.3, d / 2 + 0.2), (-w / 2 - 0.3, d / 2 + 0.2)])
    if front or p > 0:                                                                # plinth (and veranda floor) down to the ground; back ranges on a footing
        mb.add('brick' if wall != 'mud' else 'earthwork', *box(w + 0.3, d + 0.15 + p, pl + drop + 0.05, -drop - 0.05, taper=0.03, y=(0.15 - p) / 2), tint=0.5, frame=fr)
        if drop > 0.25 and pl + drop > 0.55:                                          # downhill: a step down from the plinth in front
            mb.add('brick' if wall != 'mud' else 'earthwork', *box(min(1.6, w - 0.4), 0.4, pl * 0.5 + drop * 0.5, -drop - 0.05, y=-d / 2 - p - 0.25), tint=0.5, frame=fr)
    else:
        if drop > 0.06: mb.add('earthwork', *box(w + 0.1, d + 0.1, drop + 0.08, -drop - 0.05), tint=0.5, frame=fr)
        pl = 0.0
    z1 = pl + h1
    yof = lambda z: -d / 2                                                            # the front face of the walls
    door = None
    if shop:                                                                          # open front: back wall set in, piers, lintel, shelves
        rd = 0.9
        mb.add(wall, *box(w, d - rd, h1, pl, y=rd / 2, top=False), frame=fr, vt=[u] * 8)
        for sx in (-1, 1): mb.add(wall, *box(0.45, rd, h1, pl, x=sx * (w / 2 - 0.225), y=-d / 2 + rd / 2, top=False), frame=fr, vt=[u] * 8)
        mb.add(wall, *box(w - 0.9, rd, 0.5, z1 - 0.5, y=-d / 2 + rd / 2), frame=fr, vt=[u] * 8)
        mb.add('timber', *box(w - 1.0, 0.16, 0.18, z1 - 0.62, y=-d / 2 - 0.02), frame=fr)
        for k in range(2): mb.add('timber', *box(w - 1.1, 0.35, 0.05, pl + 1.0 + 0.55 * k, y=-d / 2 + rd - 0.18), frame=fr)    # shelves
        mb.add('timber', *box(w - 1.0, 1.0, 0.45, pl, y=-d / 2 - 0.05), frame=fr); mb.add('thatch', *box(w - 1.0, 1.0, 0.03, pl + 0.45, y=-d / 2 - 0.05), tint=0.9, frame=fr)
        for i in range(R.randint(2, 4)):                                              # goods on the counter and the shelves
            x = R.uniform(-w / 2 + 0.8, w / 2 - 0.8); k = R.random()
            if k < 0.5: r = R.uniform(0.13, 0.2); mb.add('pot', *cyl(r * 0.7, r * 1.6, pl + 0.48, 7, x, -d / 2 - 0.1, r2=r), frame=fr)
            elif k < 0.8: mb.add('goods', *box(0.5, 0.4, 0.22, pl + 0.48, taper=0.06, x=x, y=-d / 2 - 0.1), frame=fr)
            else: mb.add('cloth', *box(0.6, 0.3, 0.12, pl + 1.06, x=x, y=-d / 2 + rd - 0.2), frame=fr)
        if R.random() < 0.6:                                                          # cloth awning on two poles, or a propped shutter board
            mb.add('cloth', *slope(w - 0.4, -d / 2 - 0.02, -d / 2 - p - 0.05, z1 - 0.55, z1 - 0.9, 0.03), tint=R.random(), frame=fr)
            for sx in (-1, 1): mb.add('timber', *box(0.08, 0.08, z1 - 0.9 + drop, -drop, x=sx * (w / 2 - 0.3), y=-d / 2 - p + 0.08), frame=fr)
        else: mb.add('timber', *slope(w - 1.0, -d / 2 - 0.02, -d / 2 - 0.9, z1 - 0.6, z1 - 0.25, 0.06), frame=fr)
    else:
        mb.add(wall, *box(w, d, h1, pl, top=False), frame=fr, vt=[u] * 8)
        if S.get('dado') and front: mb.add('ochre', *box(w + 0.06, d + 0.06, 0.85, pl, top=False), tint=R.random(), frame=fr)
        dw = R.uniform(0.9, 1.15) + (0.25 if wall == 'lime' else 0.0); dh = min(h1 - 0.5, R.uniform(1.9, 2.1)); dx = R.uniform(-1, 1) * max(0.0, w / 2 - dw - 0.8)
        mb.add('timber', *box(dw, 0.06, dh, pl, x=dx, y=-d / 2 - 0.02), tint=0.35, frame=fr)                                   # the door leaf, set in
        mb.add('timber', *frame_ring(dw, dh, pl, t=0.14, dep=0.13, sill=False), tint=0.6, frame=(cx + dx * math.cos(a) - (-d / 2) * math.sin(a), cy + dx * math.sin(a) + (-d / 2) * math.cos(a), a))
        door = (dx, dw + 0.28, pl + dh + 0.14)
        if front:                                                                     # one or two small windows, high up: shutters or a jali
            for wx in ((-w / 4, w / 4) if w > 6.5 else (dx - dw / 2 - 0.9 if dx > 0 else dx + dw / 2 + 0.9,)):
                if abs(wx - dx) > dw / 2 + 0.5 and abs(wx) < w / 2 - 0.5: window(mb, fr, wx, -d / 2, 0.6, 0.65, pl + 1.35, wall == 'lime')
    if st == 2:
        zb = z1; ins = 0.0 if R.random() < 0.6 else 0.3
        mb.add('timber', *box(w + 0.2, d + 0.2, 0.2, zb - 0.06), frame=fr)                                           # floor beams showing as a band
        mb.add(wall, *box(w - ins, d - ins, h2, zb + 0.22, top=False), frame=fr, vt=[u] * 8)
        for px in ((-w * 0.24, w * 0.24) if w > 5.0 else (0.0,)): window(mb, fr, px, -(d - ins) / 2, 0.8, 1.1, zb + 0.75, wall == 'lime' or S.get('balcony'))   # upper windows
        if S.get('balcony'):
            bd = max(0.8, p); bw = w * 0.82; yb = -d / 2 - bd + 0.04
            mb.add('timber', *box(bw, bd, 0.13, zb + 0.09, y=-d / 2 - bd / 2), frame=fr)
            mb.add('timber', *box(bw, 0.09, 0.08, zb + 0.22, y=yb), tint=0.6, frame=fr); mb.add('timber', *box(bw, 0.09, 0.07, zb + 0.83, y=yb), tint=0.6, frame=fr)   # rails
            npn = max(1, int(round(bw / 1.15))); pw = bw / npn
            for i in range(npn): mb.add('timber', *jali(pw - 0.05, 0.53, zb + 0.3, yb, n=7), tint=0.75, frame=(cx + (-bw / 2 + (i + 0.5) * pw) * math.cos(a), cy + (-bw / 2 + (i + 0.5) * pw) * math.sin(a), a))
            if p > 0:
                for px in np.linspace(-bw / 2 + 0.1, bw / 2 - 0.1, max(2, int(bw / 2.3) + 1)): mb.add('timber', *box(0.16, 0.16, zb - pl, pl, x=px, y=-d / 2 - p + 0.12), frame=fr)
            else:
                for px in (-bw / 2 + 0.2, bw / 2 - 0.2): mb.add('timber', *box(0.12, bd, 0.3, zb - 0.3, x=px, y=-d / 2 - bd / 2), frame=fr)   # brackets
        elif p > 0 and not shop:
            for px in np.linspace(-w / 2 + 0.2, w / 2 - 0.2, max(2, int(w / 2.8) + 1)): mb.add('timber', *box(0.16, 0.16, zb - pl - 0.1, pl, x=px, y=-d / 2 - p + 0.12), frame=fr)
            mb.add('tile' if S.get('roof', '').startswith('tile') else 'thatch', *slope(w + 0.2, -d / 2, -d / 2 - p - 0.35, zb - 0.02, zb - 0.45, 0.1), tint=R.random(), frame=fr)
        wt, dt, zt = w - ins, d - ins, zb + 0.22 + h2
        if front: weather(mb, fr, S, wall, u, w - ins, d - ins, zb + 0.22, zt, lambda z: -(d - ins) / 2, None, back_too=False)
        if front: weather(mb, fr, S, wall, u, w, d, pl, zb - 0.06, yof, None if shop else door, streaks=False, front_too=not shop)
    else:
        if p > 0 and not shop:                                                        # veranda: posts, beam and a lean-to roof
            for px in np.linspace(-w / 2 + 0.2, w / 2 - 0.2, max(2, int(w / 2.8) + 1)): mb.add('timber', *box(0.16, 0.16, h1 - 0.45, pl, x=px, y=-d / 2 - p + 0.12), frame=fr)
            mb.add('timber', *box(w, 0.14, 0.16, z1 - 0.45, y=-d / 2 - p + 0.12), frame=fr)
            mb.add('tile' if S.get('roof', '').startswith('tile') else 'thatch', *slope(w + 0.2, -d / 2, -d / 2 - p - 0.35, z1 - 0.1, z1 - 0.55, 0.1), tint=R.random(), frame=fr)
        wt, dt, zt = w, d, z1
        if front: weather(mb, fr, S, wall, u, w, d, pl, z1, yof, None if shop else door, front_too=not shop)
    _roof(mb, fr, S, wt, dt, zt, wall, t)
    mb.level = None

def window(mb, fr, x, yw, w, h, z0, jl=False):
    """A window set in the wall face at y = yw (front to -y): frame and sill standing out, shutters or a jali inside."""
    cx, cy, a = fr; c, s_ = math.cos(a), math.sin(a); f2 = (cx + x * c - yw * s_, cy + x * s_ + yw * c, a)
    mb.add('timber', *frame_ring(w, h, z0, t=0.1, dep=0.1), tint=0.6, frame=f2)
    if jl: mb.add('timber', *jali(w, h, z0, -0.03, n=5, bar=0.03, w0=0.7, h0=0.9), tint=0.75, frame=f2); mb.add('timber', *box(w, 0.02, h, z0, y=0.0), tint=0.0, frame=f2)
    else: mb.add('timber', *box(w, 0.05, h, z0, y=-0.02), tint=0.3, frame=f2)

def tree_shrine(mb, cx, cy, a):
    """Sacred tree (caitya-vrksa) on a square brick platform with a timber railing, in a gap of a street row."""
    fr = (cx, cy, a); dr = level_on(mb, cx, cy, a, [(-1.5, -1.5), (1.5, -1.5), (1.5, 1.5), (-1.5, 1.5)])
    mb.add('brick', *box(3.0, 3.0, 0.6 + dr, -dr - 0.05, taper=0.04), tint=0.5, frame=fr); mb.add('lime', *box(2.4, 2.4, 0.15, 0.55), tint=0.7, frame=fr)
    for px in (-1.35, 1.35):                                                          # railing: top rails, corner and middle posts
        mb.add('timber', *box(0.12, 2.8, 0.1, 1.15, x=px), frame=fr); mb.add('timber', *box(2.8, 0.12, 0.1, 1.15, y=px), frame=fr)
        for q in (-1.35, 0.0, 1.35): mb.add('timber', *box(0.13, 0.13, 0.65, 0.55, x=px, y=q), frame=fr)
        mb.add('timber', *box(0.13, 0.13, 0.65, 0.55, x=0.0, y=px), frame=fr)
    mb.add('ochre', *box(0.35, 0.35, 0.55, 0.7, x=0.55, y=-0.6), tint=0.3, frame=fr)                                    # a red-smeared stone
    mb.add('cloth', *box(0.04, 0.04, 2.4, 0.55, x=-1.1, y=-1.1), frame=fr); mb.add('cloth', *box(0.04, 0.5, 0.35, 2.5, x=-1.1, y=-0.85), tint=0.15, frame=fr)
    mb.level = None; tree(mb, cx, cy, R.uniform(1.0, 1.35))

def well(mb, cx, cy):
    """Brick well head with a timber frame and pulley beam, and a wet trough."""
    mb.add('brick', *cyl(0.95, 0.75, 0, 12, cx, cy)); mb.add('timber', *cyl(0.68, 0.02, 0.75, 10, cx, cy), tint=0.0)       # (dark water far down)
    a = R.uniform(0, 3.1); fr = (cx, cy, a)
    for sx in (-1, 1): mb.add('timber', *box(0.16, 0.16, 2.2, 0, x=sx * 1.15), frame=fr)
    mb.add('timber', *box(2.6, 0.14, 0.14, 2.1), frame=fr); mb.add('timber', *cyl(0.12, 0.2, 2.0, 8, 0, 0), frame=fr)
    mb.add('brick', *box(1.4, 0.5, 0.35, 0, y=-1.5), frame=fr)

def shed(mb, cx, cy, a, w, d):
    """Open cattle shed: posts and a low thatch roof, a manger along the back."""
    fr = (cx, cy, a); h = R.uniform(2.0, 2.3); dr = level_on(mb, cx, cy, a, [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)])
    for px in (-w / 2 + 0.15, w / 2 - 0.15):
        for py in (-d / 2 + 0.15, d / 2 - 0.15): mb.add('timber', *box(0.14, 0.14, h + dr + 0.05, -dr - 0.05, x=px, y=py), frame=fr)
    tt = thatch_tint(R.random() * 0.6 + 0.4, R.random()); mb.add('thatch', *gable(w, d, d * 0.35, h, over=0.4), tint=tt, frame=fr)
    mb.add('earthwork', *box(w - 0.6, 0.5, 0.45 + dr, -dr - 0.05, y=d / 2 - 0.45), frame=fr); mb.level = None

# ---------------------------------------------------------------- city blocks
def lots(mb, x0, y0, x1, y1, rich=0.15, dens=1.0, trees=True, shops=(), seed=None):
    """A town block: the houses, shops, back ranges, shrines, trees, well and sheds of tile_build.lot_plan (rows of
    houses along all four street fronts, courtyards behind them, a common yard in the middle), on a trodden yard.
    seed: the layout's seed (default: drawn from R, which the caller seeds per block)."""
    import tile_build as TB
    mb.add('yard', [(x0, y0, 0.03), (x1, y0, 0.03), (x1, y1, 0.03), (x0, y1, 0.03)], [(0, 1, 2, 3)])
    drawn = R.getrandbits(48); seed = drawn if seed is None else seed               # (drawn either way: the details below stay alike)
    for h in TB.lot_plan((x0, y0, x1, y1), rich, seed, shops):
        k = h['k']
        if k == 'house': townhouse(mb, h['x'], h['y'], h['rot'], h['w'], h['d'], h)
        elif k == 'shrine': tree_shrine(mb, h['x'], h['y'], h['rot'])
        elif k == 'well': well(mb, h['x'], h['y'])
        elif k == 'shed':
            shed(mb, h['x'], h['y'], h['rot'], h['w'], h['d'])
            if R.random() < 0.6: cow(mb, h['x'] + R.uniform(-1, 1), h['y'] + R.uniform(-0.6, 0.6))
        elif k == 'tree' and trees: tree(mb, h['x'], h['y'], h['s'])

def palace(mb, cx, cy, W=150, D=120):
    """Royal enclosure on a raised brick platform: assembly hall (sabha), residence, treasury, stables, elephant yard."""
    x0, y0, x1, y1 = cx - W / 2, cy - D / 2, cx + W / 2, cy + D / 2
    mb.add('brick', *box(W, D, 1.8, 0, taper=1.0, x=cx, y=cy)); mb.add('road', [(x0 + 1, y0 + 1, 1.83), (x1 - 1, y0 + 1, 1.83), (x1 - 1, y1 - 1, 1.83), (x0 + 1, y1 - 1, 1.83)], [(0, 1, 2, 3)])
    for (ax, ay, bx, by) in ((x0, y0, cx - 7, y0), (cx + 7, y0, x1, y0), (x0, y1, x1, y1), (x0, y0, x0, y1), (x1, y0, x1, y1)):      # enclosure wall
        L = math.hypot(bx - ax, by - ay); a = math.atan2(by - ay, bx - ax)
        mb.add('lime', *box(L, 1.1, 4.2, 1.8), tint=0.5, frame=((ax + bx) / 2, (ay + by) / 2, a)); mb.add('timber', *box(L, 1.5, 0.25, 6.0), frame=((ax + bx) / 2, (ay + by) / 2, a)); mb.add('ochre', *box(L + 0.02, 1.18, 1.3, 1.8), frame=((ax + bx) / 2, (ay + by) / 2, a)); mb.add('thatch', *gable(L, 1.2, 0.5, 6.25, 0.35), tint=0.2, frame=((ax + bx) / 2, (ay + by) / 2, a))
    for sx in (-1, 1):
        mb.add('lime', *box(5, 5, 8, 1.8, x=cx + sx * 9.5, y=y0), tint=0.5); mb.add('timber', *barrel(6, 6, 2, 9.8, 8, x=cx + sx * 9.5, y=y0)); mb.add('ochre', *box(5.06, 5.06, 1.4, 1.8, x=cx + sx * 9.5, y=y0)); mb.add('timber', *box(5.5, 5.5, 0.3, 9.6, x=cx + sx * 9.5, y=y0)); mb.add('cloth', *box(1.3, 0.05, 4.2, 4.6, x=cx + sx * 9.5, y=y0 - 2.56), tint=0.22); mb.add('timber', *box(1.6, 0.12, 2.0, 7.0, x=cx + sx * 9.5, y=y0 - 2.5), tint=0.5) if False else None; mb.add('gold', *cone(0.3, 1.3, 11.7, 8, x=cx + sx * 9.5, y=y0))
    mb.add('brick', *box(12, 10, 0.9, 0, x=cx, y=y0 - 4)); mb.add('brick', *box(12, 6, 1.4, 0, x=cx, y=y0 - 2))                      # entry steps
    mb.add('brick', *box(12, 1.4, 0.45, 0, x=cx, y=y0 - 9.3))                 # (and a low one before them: a man climbs 0.65 m)
    # doors: preview/src/render/doorways.js cuts the same ones into tiles built before 23 Dec (and leaves these alone)
    def hall(x, y, w, d, floors, a=0.0, tint=0.5, doors=()):
        fr = (x, y, a); z = 1.8
        for fl in range(floors):
            k = fl * 1.6; ww, dd = w - k * 2, d - k * 2; hh = 4.2 if fl == 0 else 3.4
            open_ = doors if fl == 0 else ()
            mb.add('lime', *(walls(ww - 2.4, dd - 2.4, hh, z, open_) if open_ else box(ww - 2.4, dd - 2.4, hh, z)), tint=tint, frame=fr)
            for side, m, dw, dh in open_:                                                                  # stone frames
                e = (dd if side == 's' else ww) / 2 - 1.2; put = lambda u, du, h, z1: mb.add('brick', *(box(du, 0.5, h, z1, x=u, y=-e) if side == 's' else box(0.5, du, h, z1, x=e, y=u)), frame=fr)
                for sg in (-1, 1): put(m + sg * (dw / 2 + 0.15), 0.3, dh, z)
                put(m, dw + 0.9, 0.4, z + dh)
            for px in np.linspace(-ww / 2 + 0.3, ww / 2 - 0.3, max(4, int(ww / 2.6))):                      # pillared veranda all round
                for py in (-dd / 2 + 0.3, dd / 2 - 0.3):
                    if py < 0 and any(q[0] == 's' and abs(px - q[1]) < q[2] / 2 + 0.16 for q in open_): continue      # (none before a door)
                    mb.add('timber', *box(0.32, 0.32, hh, z, x=px, y=py), frame=fr)
            for py in np.linspace(-dd / 2 + 0.3, dd / 2 - 0.3, max(3, int(dd / 2.6))):
                for px in (-ww / 2 + 0.3, ww / 2 - 0.3): mb.add('timber', *box(0.32, 0.32, hh, z, x=px, y=py), frame=fr)
            mb.add('timber', *box(ww + 1.2, dd + 1.2, 0.35, z + hh), frame=fr); z += hh + 0.35
            if fl < floors - 1:
                for px in np.linspace(-ww / 2, ww / 2, int(ww / 1.2)):
                    for py in (-dd / 2 - 0.3, dd / 2 + 0.3): mb.add('timber', *box(0.1, 0.1, 0.9, z, x=px, y=py), frame=fr)
                mb.add('timber', *box(ww + 0.8, 0.1, 0.1, z + 0.9, y=-dd / 2 - 0.3), frame=fr); mb.add('timber', *box(ww + 0.8, 0.1, 0.1, z + 0.9, y=dd / 2 + 0.3), frame=fr)
        k = (floors - 1) * 1.6; ww, dd = w - k * 2, d - k * 2
        mb.add('timber', *barrel(ww + 1.5, dd + 1.0, dd * 0.36, z, 12), frame=fr)
        for px in np.linspace(-ww / 2 + 1, ww / 2 - 1, max(3, int(ww / 5))): mb.add('gold', *cone(0.24, 1.1, z + dd * 0.36 - 0.15, 8, x=px), frame=fr)
    hall(cx, cy - 22, 46, 24, 2, tint=0.6, doors=(('s', 0.0, 3.0, 3.0), ('e', 4.39, 3.0, 3.0)))                 # sabha (assembly hall)
    hall(cx - 6, cy + 30, 40, 22, 3, tint=0.5)              # king's residence
    hall(cx + 48, cy + 34, 22, 16, 2, tint=0.4)             # queens' house
    hall(cx - 52, cy - 34, 18, 14, 1, a=math.pi / 2, tint=0.3)   # treasury / armoury
    hall(cx + 52, cy - 36, 18, 12, 1, a=math.pi / 2, tint=0.3)   # dice hall
    for i in range(2):                                      # stables: long thatched sheds
        fr = (cx - 50, cy + 10 + i * 20, 0); mb.add('timber', *box(34, 7, 0.3, 4.6), frame=fr); mb.add('thatch', *gable(34, 7, 2.6, 4.9, 0.8), frame=fr)
        for px in np.linspace(-16.5, 16.5, 12):
            for py in (-3.3, 3.3): mb.add('timber', *box(0.25, 0.25, 2.8, 1.8, x=px, y=py), frame=fr)
    for i in range(9): tree(mb, cx + R.uniform(20, 70), cy + R.uniform(-5, 15), 1.0)
    for i in range(10): tree(mb, cx - W / 2 + 6 + i * (W - 12) / 9, cy + D / 2 - 5, 0.8)
    for i in range(6): tree(mb, cx - 28 + i * 11, cy + 4, 0.7)
    hall(cx + 14, cy + 48, 14, 10, 1, tint=0.4); hall(cx - 22, cy - 48, 12, 9, 1, tint=0.35); hall(cx + 26, cy - 46, 12, 9, 1, tint=0.35)
    for i in range(3): mb.add('brick', *cyl(1.2, 0.9, 1.8, 12, cx - 20 + i * 4, cy + 12))          # granary jars / well heads
    for i in range(18): person(mb, cx + R.uniform(-30, 30), cy - R.uniform(36, 56)) if False else None
    mb.add('water', [(cx + 22, cy - 2, 1.86), (cx + 44, cy - 2, 1.86), (cx + 44, cy + 14, 1.86), (cx + 22, cy + 14, 1.86)], [(0, 1, 2, 3)])   # lotus pool
    mb.add('brick', *box(24, 18, 0.25, 1.8, x=cx + 33, y=cy + 6, top=False))

def fire_altar(mb, cx, cy):
    """Open sacrificial ground with a brick fire altar in the shape of a bird (agnicayana) and three hearths; no temples in this period."""
    mb.add('brick', *box(9, 5, 0.9, 0, x=cx, y=cy)); mb.add('brick', *box(4, 3.4, 0.9, 0, x=cx - 6, y=cy)); mb.add('brick', *box(2.4, 2.4, 0.9, 0, x=cx + 5.6, y=cy))
    for sy in (-1, 1): mb.add('brick', *box(4.5, 7, 0.9, 0, x=cx + 0.5, y=cy + sy * 5.6), frame=None)
    mb.add('brick', *cyl(1.3, 0.5, 0, 12, cx + 14, cy)); mb.add('brick', *box(2.4, 2.4, 0.5, 0, x=cx - 14, y=cy)); mb.add('brick', *cyl(1.2, 0.5, 0, 12, cx, cy - 13, r2=0.9))
    for px in np.linspace(-18, 18, 7):
        for py in (-17, 17): mb.add('timber', *box(0.3, 0.3, 4.0, 0, x=cx + px, y=cy + py))
    mb.add('thatch', *gable(38, 9, 2.5, 4.0, 0.6, x=cx, y=cy + 22)); [mb.add('timber', *box(0.3, 0.3, 4, 0, x=cx + px, y=cy + 22 + py)) for px in np.linspace(-18, 18, 7) for py in (-4, 4)]

def arena(mb, cx, cy, r=24):
    """Wrestling / display ground (akhara, rangabhumi): sand ring with tiered timber stands."""
    mb.add('sand', *cyl(r, 0.08, 0, 40, cx, cy))
    for k in range(3):
        for i in range(40):
            a0 = 2 * math.pi * i / 40
            if abs(math.sin(a0)) < 0.25 and math.cos(a0) > 0: continue
            mb.add('timber', *box(2 * math.pi * (r + 2 + k * 2.2) / 40 + 0.1, 2.2, 0.9 + k * 0.9, 0), frame=(cx + (r + 2 + k * 2.2) * math.cos(a0), cy + (r + 2 + k * 2.2) * math.sin(a0), a0 + math.pi / 2))
    for i in range(12):
        a0 = 2 * math.pi * i / 12 + 0.26; mb.add('timber', *box(0.3, 0.3, 7.5, 0, x=cx + (r + 9) * math.cos(a0), y=cy + (r + 9) * math.sin(a0)))
        mb.add('cloth', *box(0.06, 1.6, 0.9, 6.4), frame=(cx + (r + 9) * math.cos(a0), cy + (r + 9) * math.sin(a0) + 0.8, 0))

def build(people=True, quiet_box=None, real=False):
    mb = MB(); mb.trees = [] if real else None; C = CITY; x0, x1, y0, y1 = C['x0'], C['x1'], C['y0'], C['y1']
    gates = fortifications(mb)
    # ground, city floor, roads
    mb.add('ground', [(-14000, -14000, -0.02), (14000, -14000, -0.02), (14000, 14000, -0.02), (-14000, 14000, -0.02)], [(0, 1, 2, 3)])
    mb.add('yard', [(x0, y0, 0.01), (x1, y0, 0.01), (x1, y1, 0.01), (x0, y1, 0.01)], [(0, 1, 2, 3)])
    rz = [0.05]
    def road(ax, ay, bx, by, w, z=None):
        rz[0] += 0.0012; z = rz[0] if z is None else z
        L = math.hypot(bx - ax, by - ay); a = math.atan2(by - ay, bx - ax)
        mb.add('road', [(-L / 2, -w / 2, z), (L / 2, -w / 2, z), (L / 2, w / 2, z), (-L / 2, w / 2, z)], [(0, 1, 2, 3)], frame=((ax + bx) / 2, (ay + by) / 2, a))
    PAL = (0, 100, 150, 120)                                   # palace cx, cy, W, D
    xs = [x0 + 14, -140, -75, -7, 7, 75, 133, 147, x1 - 14]; ys = [y0 + 14, -120, -66, -7, 7, 40, 160, y1 - 14]
    road(x0, 0, x1 + 40, 0, 14); road(0, y0 - 40, 0, 40, 14); road(140, 0, 140, y1 + 40, 12); road(x0 - 400, 0, x0, 0, 10); road(0, y0 - 600, 0, y0, 10)
    for x in (-140, -75, 75): road(x, y0 + 8, x, y1 - 8, 6)
    for y in (-120, -66): road(x0 + 8, y, x1 - 8, y, 6)
    road(x0 + 8, 163, x1 - 8, 163, 6); road(-82, 36, 82, 36, 8)
    for (ax, ay, bx, by) in ((x0 + 8, y0 + 8, x1 - 8, y0 + 8), (x0 + 8, y1 - 8, x1 - 8, y1 - 8)): road(ax, ay, bx, by, 6)
    for x in (x0 + 8, x1 - 8): road(x, y0 + 8, x, y1 - 8, 6)
    palace(mb, PAL[0], PAL[1], PAL[2], PAL[3])
    special = {(-140, -66): 'altar', (75, -120): 'arena'}
    bx = [x0 + 11, -143, -137, -78, -72, -7, 7, 72, 78, 134, 146, x1 - 11]; by_ = [y0 + 11, -123, -117, -69, -63, -7, 7, 160, 166, y1 - 11]
    cols = [(bx[0], bx[1]), (bx[2], bx[3]), (bx[4], bx[5]), (bx[6], bx[7]), (bx[8], bx[9]), (bx[10], bx[11])]
    rows = [(by_[0], by_[1]), (by_[2], by_[3]), (by_[4], by_[5]), (by_[6], by_[7])]
    for ci, (ca, cb) in enumerate(cols):
        for ri, (ra, rb) in enumerate(rows):
            if ri == 3:                                           # northern band: palace takes the middle
                if ca >= -78 and cb <= 78: continue
                if ca < -78 and cb > -78: cb = -78
                if cb > 78 and ca < 78: ca = 78
                if cb - ca < 12: continue
                lots(mb, ca, ra, cb, rb, rich=0.35); continue
            if (ca, ra) == (bx[2], by_[4]): fire_altar(mb, (ca + cb) / 2, (ra + rb) / 2); continue
            if (ca, ra) == (bx[8], by_[2]): arena(mb, (ca + cb) / 2, (ra + rb) / 2, 17); continue
            near = abs((ca + cb) / 2) < 80 and abs((ra + rb) / 2) < 70
            lots(mb, ca, ra, cb, rb, rich=0.4 if near else 0.12)
    # market: stalls along the royal road from the centre to the river gate, and at the crossing
    for x in np.arange(12, 198, 4.4):
        if 68 < x < 82 or 130 < x < 150: continue
        for sy in (-1, 1):
            if R.random() < 0.85: stall(mb, x, sy * 5.4, 0 if sy > 0 else math.pi, w=R.uniform(2.8, 3.6))
    for y in np.arange(-60, -12, 4.6):
        for sx in (-1, 1):
            if R.random() < 0.7: stall(mb, sx * 5.6, y, -sx * math.pi / 2)
    # river, sand bank, ghats, boats
    rx = C['river_x']
    mb.add('water', [(rx, -14000, 0.02), (rx + 620, -14000, 0.02), (rx + 620, 14000, 0.02), (rx, 14000, 0.02)], [(0, 1, 2, 3)])
    mb.add('sand', [(rx - 26, -14000, 0.0), (rx + 3, -14000, 0.0), (rx + 3, 14000, 0.0), (rx - 26, 14000, 0.0)], [(0, 1, 2, 3)])
    mb.add('sand', [(rx + 610, -14000, 0.03), (rx + 680, -14000, 0.03), (rx + 680, 14000, 0.03), (rx + 610, 14000, 0.03)], [(0, 1, 2, 3)])
    R2 = random.Random(21)
    for i in range(16):                                           # sandbars in the braided river
        bx, by = rx + R2.uniform(110, 560), R2.uniform(-2600, 2600); bl, bw = R2.uniform(140, 520), R2.uniform(18, 60); n_ = 20
        pts = [(bx + bw * math.cos(t) * (1 + 0.25 * math.sin(3 * t + i)), by + bl * math.sin(t), 0.05) for t in [2 * math.pi * k / n_ for k in range(n_)]]
        mb.add('sand', [(bx, by, 0.06)] + pts, [(0, 1 + k, 1 + (k + 1) % n_) for k in range(n_)])
    for i in range(420):                                          # far bank: tree line, scattered trees
        fx = rx + 690 + abs(R2.gauss(0, 420)); fy = R2.uniform(-3200, 3200); tree(mb, fx, fy, R2.uniform(1.0, 1.9))
    for i in range(70):
        fx, fy, fw, fh = rx + R2.uniform(720, 1900), R2.uniform(-2600, 2600), R2.uniform(50, 140), R2.uniform(50, 90)
        mb.add('crop', [(fx, fy, 0.02), (fx + fw, fy, 0.02), (fx + fw, fy + fh, 0.02), (fx, fy + fh, 0.02)], [(0, 1, 2, 3)])
    road(x1 + 40, 0, rx - 5, 0, 10)
    for k in range(5): mb.add('brick', *box(8 - k * 0.0, 60, 0.35, 0.0 + (4 - k) * 0.0, x=rx - 8 + k * 2.6, y=0, taper=0), tint=0.5) if k == 0 else mb.add('brick', *box(2.6, 60, 0.3 + 0.0, -0.05 * k, x=rx - 6 + k * 2.4, y=0))
    for i in range(14): boat(mb, rx + R.uniform(6, 60), R.uniform(-260, 260), R.uniform(1.2, 1.9), L=R.uniform(5, 9))
    for i in range(5): boat(mb, rx + R.uniform(120, 480), R.uniform(-600, 600), R.uniform(1.3, 1.8), L=R.uniform(7, 11))
    # outside the walls: fields, cattle pens, village huts, groves, hermitage, cremation ground
    def clear(x, y, pad=40): return not (x0 - pad < x < x1 + pad and y0 - pad < y < y1 + pad) and x < rx - 40 and abs(y) > 9 and abs(x) > 9
    occupied = []
    def free(x, y, r):
        return all((x - ox) ** 2 + (y - oy) ** 2 > (r + orr) ** 2 for ox, oy, orr in occupied)
    HAM = ((-330, -130, 22), (-90, -300, 26), (250, -300, 18), (-300, 120, 20), (40, 300, 16), (-640, 180, 24), (-480, -420, 20), (-120, 520, 18))
    GRO = ((-420, 250, 60), (-330, -360, 45), (150, -420, 50), (-560, -80, 40), (120, 420, 45), (-700, -500, 60), (-250, 600, 50), (-800, 350, 55))
    # cremation ground (shmashana) outside the walls to the south-east, near the river: ash patch, low platforms, wood piles
    sx_, sy_ = 282, -205; occupied.append((sx_, sy_, 34)); n_ = 18
    mb.add('sand', [(sx_, sy_, 0.03)] + [(sx_ + 24 * math.cos(6.283 * k / n_), sy_ + 17 * math.sin(6.283 * k / n_), 0.025) for k in range(n_)], [(0, 1 + k, 1 + (k + 1) % n_) for k in range(n_)])
    for (dx, dy) in ((-9, 3), (0, -4), (9, 4), (-3, 9)):
        mb.add('brick', *box(3.2, 1.8, 0.35, 0.0, x=sx_ + dx, y=sy_ + dy)); mb.add('timber', *box(2.4, 1.0, 0.7, 0.35, x=sx_ + dx, y=sy_ + dy), tint=0.2)
    for hx, hy, n in HAM: occupied.append((hx + 15, hy, 42))
    for gx, gy, n in GRO: occupied.append((gx, gy, 38))
    y = -1250.0
    while y < 1250:                                              # strip fields: long narrow plots in bands, as around old villages
        bh = R.uniform(45, 85); x = -1500.0 + R.uniform(0, 40)
        while x < rx - 70:
            w = R.uniform(35, 120)
            cxm, cym = x + w / 2, y + bh / 2
            if R.random() < 0.82 and clear(x, y, 22) and clear(x + w, y + bh, 22) and clear(cxm, cym, 22) and clear(x + w, y, 22) and clear(x, y + bh, 22) and free(cxm, cym, min(w, bh) / 2) and abs(cym) > bh / 2 + 9 and not (-w / 2 - 9 < cxm < w / 2 + 9 and cym < 0):
                g_ = 1.6; mb.add('crop', [(x + g_, y + g_, 0.02), (x + w - g_, y + g_, 0.02), (x + w - g_, y + bh - g_, 0.02), (x + g_, y + bh - g_, 0.02)], [(0, 1, 2, 3)])
                if R.random() < 0.25: tree(mb, x + R.uniform(2, w - 2), y + 1.0, R.uniform(0.9, 1.5))
            x += w
        y += bh
    for i in range(700):
        x, y = R.uniform(-1700, rx - 30), R.uniform(-1700, 1700)
        if clear(x, y, 45): tree(mb, x, y, R.uniform(0.9, 1.8))
    for i in range(260):                                         # trees along the roads, moat and river bank
        k = R.random()
        if k < 0.3: x, y = R.uniform(x0 - 420, x0 - 30), R.choice([-1, 1]) * R.uniform(9, 16)
        elif k < 0.55: x, y = R.choice([-1, 1]) * R.uniform(9, 16), R.uniform(y0 - 600, y0 - 30)
        elif k < 0.8: x, y = rx - R.uniform(30, 60), R.uniform(-900, 900)
        else: x, y = R.uniform(x0 - 60, x1 + 60), R.choice([y0 - R.uniform(34, 50), y1 + R.uniform(34, 50)])
        if clear(x, y, 30) or abs(y) < 20 or abs(x) < 20: tree(mb, x, y, R.uniform(1.0, 1.7))
    for gx, gy, n in GRO:      # dense groves
        for i in range(n):
            x, y = gx + R.gauss(0, 45), gy + R.gauss(0, 45)
            if clear(x, y, 40): tree(mb, x, y, R.uniform(1.1, 2.0))
    for vx, vy, n in HAM:   # hamlets and cattle pens
        for i in range(n):
            x, y = vx + R.gauss(0, 28), vy + R.gauss(0, 28)
            if not clear(x, y, 35): continue
            (round_hut(mb, x, y, R.uniform(1.8, 2.6)) if R.random() < 0.5 else hut(mb, x, y, R.uniform(0, 6.28), R.uniform(4, 7), R.uniform(3.5, 5)))
        for i in range(n):
            x, y = vx + 50 + R.gauss(0, 14), vy + R.gauss(0, 14)
            if clear(x, y, 30): cow(mb, x, y)
    if people:
        for i in range(260):
            k = R.random()
            if k < 0.45: x, y = R.uniform(x0 + 20, x1 + 100), R.gauss(0, 2.6)
            elif k < 0.65: x, y = R.gauss(0, 2.6), R.uniform(y0 - 60, 36)
            elif k < 0.8: x, y = R.uniform(-60, 60), R.uniform(46, 70)
            else: x, y = R.choice([-140, -75, 75, 140]) + R.gauss(0, 1.5), R.uniform(y0 + 20, y1 - 20)
            if quiet_box and quiet_box[0] < x < quiet_box[2] and quiet_box[1] < y < quiet_box[3]: continue
            person(mb, x, y)
        for i in range(16):
            horiz = R.random() < 0.6
            cx_, cy_ = (R.uniform(x0 - 200, x1 + 60) if horiz else R.gauss(0, 2)), (R.gauss(0, 2.5) if horiz else R.uniform(y0 - 300, 30))
            if quiet_box and quiet_box[0] < cx_ < quiet_box[2] and quiet_box[1] < cy_ < quiet_box[3]: continue
            cart(mb, cx_, cy_, 0 if horiz else 1.5708)
    if quiet_box:
        from mathutils import noise, Vector
        qx0, qy0, qx1, qy1 = quiet_box; st = 0.28; nx = int((qx1 - qx0) / st) + 1; ny = int((qy1 - qy0) / st) + 1; v = []; f = []
        for j in range(ny):
            for i in range(nx):
                x = qx0 + i * st; y = qy0 + j * st
                z = 0.10 + 0.045 * noise.noise(Vector((x * 0.6, y * 0.6, 0))) + 0.015 * noise.noise(Vector((x * 1.7, y * 1.7, 3)))
                for rx_ in (-2.3, -0.9, 0.7, 2.1):                       # cart ruts along the royal road
                    dx = x - rx_ - 0.25 * noise.noise(Vector((y * 0.05, rx_, 0))); z -= 0.03 * math.exp(-dx * dx / 0.02) * (abs(x) < 6)
                v.append((x, y, z))
        for j in range(ny - 1):
            for i in range(nx - 1): k = j * nx + i; f.append((k, k + 1, k + nx + 1, k + nx))
        mb.add('street', v, f)
        for i in range(260):                                             # litter of straw, stones and dung by the roadside
            x, y = R.uniform(-7, 7), R.uniform(qy0 + 5, qy1 - 5)
            if abs(x) < 1.2 and R.random() < 0.7: continue
            mb.add(R.choice(['pot', 'thatch', 'earthwork', 'earthwork']), *blob(R.uniform(0.03, 0.09), x, y, 0.1, sq=0.5, jit=0.3))
        if real:
            import dressing
            dressing.street(mb, box, cyl)
    M = materials()
    if real:
        import real as RL
        RL.upgrade(M)
        import dressing
        dressing.materials(M, tinted)
    obs = mb.build(M, smooth=('leaf', 'water', 'gold', 'people', 'street', 'goods', 'skin') + (dressing.SMOOTH if real else ())); obs['_mb'] = mb
    if real: RL.plant(mb.trees)
    return obs, gates
