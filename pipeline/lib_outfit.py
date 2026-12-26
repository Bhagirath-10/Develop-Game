import bpy, bmesh, math, numpy as np, mathutils
V = mathutils.Vector

# ---------- materials ----------
def _pr(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']

# hem borders woven into the cloth: (from, to, which border colour) along the cloth's height (UV v, 0 = hem).  Bands are
# a few cm wide at least, so they still read on a figure 5-10 m away (finer lines vanish at that distance).
BORDERS = {
    'border': ((0.0, 0.035, 0), (0.035, 0.095, 1), (0.095, 0.115, 0)),                # a band with dark edges (the old look)
    'wide': ((0.0, 0.025, 0), (0.025, 0.17, 1), (0.17, 0.195, 0)),                     # a broad band of gold or colour
    'double': ((0.0, 0.05, 1), (0.05, 0.07, 0), (0.115, 0.155, 1)),                    # two bands with plain cloth between
    'bands': ((0.0, 0.04, 0), (0.065, 0.09, 1), (0.115, 0.14, 1), (0.165, 0.19, 1)),   # a hem and three woven lines
    'stripes': ((0.0, 0.035, 0), (0.035, 0.08, 1), (0.08, 0.095, 0)),
    'checks': ((0.0, 0.05, 0),),
}
STRIPES = dict(freq=2.0, width=0.36, check_v=5.5)     # warp stripes per UV unit round the cloth (about 17 cm), share of a period

# The renders use AgX (lib_scene.setup_cycles), which keeps skin and whites soft but lifts a bright saturated dye toward
# white: saffron turned peach, turmeric cream.  Most of that was white light the cloth itself added: a 4 % white
# specular and a white sheen spread over a matt, rough cloth by the large studio lights (saffron + white = peach).
# Dyed cotton has almost no gloss, and what silk shines with is tinted by its dye, so cloth gets a low specular and a
# dye-tinted sheen and specular tint; dye() then deepens strongly saturated colours a little (AgX compresses chroma
# the more the brighter a colour is).  Greys and whites (low saturation) are left as they are, and skin is not cloth.
CLOTH_SPEC = dict(cotton=0.16, silk=0.28)

def _sat(c):
    mx = max(c); return 0.0 if mx <= 1e-6 else 1.0 - min(c) / mx

def dye(color, deepen=(0.12, 1.3), push=0.5, floor=0.5):
    """A cloth colour as it should be put into the shader so it reads true under AgX: strongly saturated colours deeper
    (value; the brighter the colour the more, since AgX washes bright dyes out the most: saffron, turmeric) and a little
    purer (the weakest channel pulled down); weak ones (whites, creams, greys) nearly unchanged (s^2 weighting).
    Tuned on swatches under the portrait lights (char_build.portraits)."""
    c = [max(0.0, float(x)) for x in color[:3]]; s = _sat(c); w = s * s
    if w < 1e-4: return tuple(c)
    lo = min(c); mx = max(c); Y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
    out = [x - push * w * lo * (1.0 - (x - lo) / max(mx - lo, 1e-6)) for x in c]      # pull the weakest channel(s) down
    k = max(floor, 1.0 - w * (deepen[0] + deepen[1] * Y))
    return tuple(max(0.0, x * k) for x in out)

def _lum_g(c):
    """Lightness of a linear colour as the eye judges it (display gamma)."""
    return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) ** (1 / 2.2)

def band_contrast(band, base, need=0.16):
    """A hem band or stripe colour pushed away from the cloth's own colour (in lightness) until it reads from afar:
    darker bands darker, lighter bands lighter.  Colours already far apart in hue or lightness stay."""
    band = tuple(float(x) for x in band[:3]); base = tuple(float(x) for x in base[:3])
    A = [x ** (1 / 2.2) for x in base]; B = [x ** (1 / 2.2) for x in band]
    if sum((a - b) ** 2 for a, b in zip(A, B)) ** 0.5 > 0.30: return band
    la, lb = _lum_g(base), _lum_g(band)
    if abs(la - lb) >= need: return band
    if lb <= la or la > 0.75:                       # darken
        tgt = max(0.02, la - need); k = (tgt / max(lb, 1e-3)) ** 2.2
    else:                                           # lighten (keep the hue: scale, at most to 0.9 in a channel)
        tgt = min(0.97, la + need); k = min((tgt / max(lb, 1e-3)) ** 2.2, 0.9 / max(max(band), 1e-3))
    return tuple(x * k for x in band)

def _tile_noise(H, W, seed, n=10):
    """Soft dye / fold variation in UV space, repeating seamlessly across u (whole waves per tile), values about 0..1."""
    rng = np.random.default_rng(seed); u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H
    U, Vv = np.meshgrid(u, v); acc = np.zeros((H, W))
    for i in range(n):
        fu = int(rng.integers(1, 4)) * rng.choice((-1, 1)); fv = rng.uniform(3, 12) * (1 + i // 4)
        acc += rng.uniform(0.5, 1.0) / (1 + i // 4) * np.sin(2 * np.pi * (fu * U + fv * Vv) + rng.uniform(0, 6.28))
    acc = acc / (acc.std() + 1e-6)
    return np.clip(0.5 + 0.11 * acc, 0.0, 1.0)

def _srgb(x):
    x = np.clip(x, 0.0, 1.0); return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def cloth_image(name, color, pattern=None, pattern_col=None, border=None, freq=None, width=None, fold=0.3, seed=0, W=256, H=1024,
                edges=None):
    """The cloth's whole colour as a picture in its UV space (u round the body, one tile per UV unit; v 0 = hem, 1 = top):
    the dye with soft variation, warp stripes or checks, the woven hem border.  The same picture colours the render and
    the game .glb (the glTF exporter reads an image wired straight into Base Color), so both show the same pattern.
    edges: the border also runs up both side edges (u = 0 and 1; a veil's edges round the face), edges = the cloth's
    length round (u) over its height (v), so the side bands are as wide as the hem's."""
    freq = STRIPES['freq'] if freq is None else freq; width = STRIPES['width'] if width is None else width
    u = (np.arange(W) + 0.5) / W; v = (np.arange(H) + 0.5) / H; U, Vv = np.meshgrid(u, v)
    col = np.empty((H, W, 3)); col[:] = color
    if pattern in ('stripes', 'checks') and pattern_col is not None:
        f = np.mod(U * freq, 1.0) < width
        if pattern == 'checks': f |= np.mod(Vv * freq * STRIPES['check_v'], 1.0) < width * 0.8
        col[f] = pattern_col
    segs = BORDERS.get(pattern or 'border') if border else None
    if segs:
        for a, b, k in segs: col[(Vv >= a) & (Vv < b)] = border[k]
        if edges:
            D = np.minimum(U, 1.0 - U) * edges
            for a, b, k in segs: col[(D >= a) & (D < b) & (Vv >= a)] = border[k]
    col *= (1.0 - fold + fold * _tile_noise(H, W, seed))[..., None]
    rgba = np.ones((H, W, 4), np.float32); rgba[..., :3] = _srgb(col)
    img = bpy.data.images.new(name + '_dye', W, H, alpha=False); img.pixels.foreach_set(rgba.ravel()); img.pack()
    return img

def _cloth_finish(m, nt, p, tc, color, rough, sheen, silk, weave, bump, uvw):
    """Gloss, sheen and weave shared by every cloth: a low dye-tinted specular, a dye-tinted sheen, a fine weave bump."""
    mx_ = max(max(color), 1e-4); tint = tuple(0.35 + 0.65 * c / mx_ for c in color)       # the dye's hue at full value
    p.inputs['Roughness'].default_value = rough
    try:
        p.inputs['Specular IOR Level'].default_value = CLOTH_SPEC['silk' if silk else 'cotton']
        p.inputs['Specular Tint'].default_value = (*tint, 1)
        p.inputs['Sheen Weight'].default_value = sheen; p.inputs['Sheen Roughness'].default_value = 0.5
        p.inputs['Sheen Tint'].default_value = (*tint, 1)
    except Exception: pass
    w1 = nt.nodes.new('ShaderNodeTexWave'); w1.wave_type = 'BANDS'; w1.bands_direction = 'X'; w1.inputs['Scale'].default_value = weave
    w2 = nt.nodes.new('ShaderNodeTexWave'); w2.wave_type = 'BANDS'; w2.bands_direction = 'Y' if uvw == 'UV' else 'Z'; w2.inputs['Scale'].default_value = weave
    for w in (w1, w2):
        w.inputs['Distortion'].default_value = 1.5; w.inputs['Detail'].default_value = 1.0
        nt.links.new(tc.outputs[uvw], w.inputs['Vector'])
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    nt.links.new(w1.outputs['Color'], mx.inputs[1]); nt.links.new(w2.outputs['Color'], mx.inputs[2])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = 0.0006
    nt.links.new(mx.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], p.inputs['Normal'])

def mat_cloth(name, color, rough=0.85, weave=900.0, bump=0.25, sheen=0.06, border=None, fold=0.35, pattern=None, pattern_col=None,
              stripe_freq=None, stripe_width=None, silk=None, raw=False, edges=None):
    """Cloth: a fine weave (bump), soft dye and fold shading, and optionally a woven hem border (border = two colours)
    and a pattern (stripes / checks / the BORDERS hem bands; needs the cloth's UVs: u round, v up from the hem).
    Patterned cloth gets its colour from a picture (cloth_image), which the .glb keeps; plain cloth exports its colour
    ('cm_color').  The render's colours go through dye() (raw=True keeps them as given), bands through band_contrast().
    The .glb keeps the true dye colours: the game's ACES tone map does not wash bright dyes out the way AgX does (dye()'s
    deepening there made turmeric and yellow look mustard).  A patterned cloth therefore holds two pictures: the game's
    (first input of a plain Mix node, which the glTF exporter finds first) and the render's (what the Mix shows)."""
    silk = (sheen >= 0.12) if silk is None else silk
    c0 = tuple(float(x) for x in color[:3]); color = c0 if raw else dye(c0)
    m, nt, p = _pr(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    m['cm_color'] = tuple(c * (1 - 0.5 * fold) for c in c0)         # plain colour for the .glb export: the true dye
    uv = pattern is not None and (border or pattern in ('stripes', 'checks'))
    if uv:
        pc = None if pattern_col is None else band_contrast(dye(pattern_col) if not raw else pattern_col, color)
        bd = None if not border else tuple(band_contrast(dye(b) if not raw else b, color) for b in border)
        seed = sum(ord(ch) for ch in name) + int(sum(c0) * 1000)
        def tex(img):
            tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'; tx.extension = 'REPEAT'
            nt.links.new(tc.outputs['UV'], tx.inputs['Vector']); return tx
        tx = tex(cloth_image(name, color, pattern, pc, bd, stripe_freq, stripe_width, fold, seed=seed, edges=edges))
        if raw: nt.links.new(tx.outputs['Color'], p.inputs['Base Color'])
        else:
            pcg = None if pattern_col is None else band_contrast(pattern_col, c0)
            bdg = None if not border else tuple(band_contrast(b, c0) for b in border)
            tg = tex(cloth_image(name + '_game', c0, pattern, pcg, bdg, stripe_freq, stripe_width, fold, seed=seed, edges=edges))
            mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MIX'; mx.inputs[0].default_value = 1.0
            nt.links.new(tg.outputs['Color'], mx.inputs[1]); nt.links.new(tx.outputs['Color'], mx.inputs[2])
            nt.links.new(mx.outputs[0], p.inputs['Base Color'])
        m['ry_keep'] = 1                                               # the .glb exporter reads the (game) picture as it is
        _cloth_finish(m, nt, p, tc, color, rough, sheen, silk, weave, bump, 'UV')
        return m
    uvw = 'Object'
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 6
    nt.links.new(tc.outputs['Object'], nz.inputs['Vector'])
    base = nt.nodes.new('ShaderNodeMixRGB'); base.blend_type = 'MULTIPLY'; base.inputs[0].default_value = fold
    base.inputs[1].default_value = (*color, 1); nt.links.new(nz.outputs['Fac'], base.inputs[2])
    nt.links.new(base.outputs[0], p.inputs['Base Color'])
    _cloth_finish(m, nt, p, tc, color, rough, sheen, silk, weave, bump, uvw)
    return m

def mat_gold(name='Gold', color=(0.83, 0.56, 0.18), rough=0.32):
    m, nt, p = _pr(name)
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Metallic'].default_value = 1.0
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 180; nz.inputs['Detail'].default_value = 4
    rr = nt.nodes.new('ShaderNodeMapRange'); rr.inputs[3].default_value = rough - 0.1; rr.inputs[4].default_value = rough + 0.2
    nt.links.new(nz.outputs['Fac'], rr.inputs[0]); nt.links.new(rr.outputs[0], p.inputs['Roughness'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.2; bp.inputs['Distance'].default_value = 0.001
    nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs[0], p.inputs['Normal'])
    return m

def mat_leather(name='Leather', color=(0.11, 0.055, 0.028), rough=0.55):
    m, nt, p = _pr(name)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 60; nz.inputs['Detail'].default_value = 8
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 500
    mixc = nt.nodes.new('ShaderNodeMixRGB'); mixc.blend_type = 'MULTIPLY'; mixc.inputs[0].default_value = 0.6
    mixc.inputs[1].default_value = (*color, 1); nt.links.new(nz.outputs['Fac'], mixc.inputs[2])
    nt.links.new(mixc.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
    m['cm_color'] = tuple(c * 0.75 for c in color)
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.0008
    nt.links.new(vo.outputs['Distance'], bp.inputs['Height']); nt.links.new(bp.outputs[0], p.inputs['Normal'])
    return m

def mat_scales(name='Kavacha', color=(0.83, 0.56, 0.18), rough=0.28, scale=55.0):
    """Metal armour of small overlapping plates (Karna's golden kavacha): gold with a cell bump and darker seams."""
    m, nt, p = _pr(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = scale
    nt.links.new(tc.outputs['Object'], vo.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeMapRange'); ramp.inputs[1].default_value = 0.0; ramp.inputs[2].default_value = 0.12
    nt.links.new(vo.outputs['Distance'], ramp.inputs[0])
    mix = nt.nodes.new('ShaderNodeMixRGB'); mix.inputs[1].default_value = (color[0] * 0.35, color[1] * 0.3, color[2] * 0.25, 1)
    mix.inputs[2].default_value = (*color, 1); nt.links.new(ramp.outputs[0], mix.inputs[0])
    nt.links.new(mix.outputs[0], p.inputs['Base Color']); p.inputs['Metallic'].default_value = 1.0; p.inputs['Roughness'].default_value = rough
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; bp.inputs['Distance'].default_value = 0.002
    nt.links.new(ramp.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], p.inputs['Normal'])
    m['cm_color'] = tuple(color)
    return m

def mat_wood(name='Wood', color=(0.16, 0.075, 0.03)):
    m, nt, p = _pr(name)
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 25; nz.inputs['Detail'].default_value = 8
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 14); tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Object'], mp.inputs[0]); nt.links.new(mp.outputs[0], nz.inputs['Vector'])
    mixc = nt.nodes.new('ShaderNodeMixRGB'); mixc.blend_type = 'MULTIPLY'; mixc.inputs[0].default_value = 0.7
    mixc.inputs[1].default_value = (*color, 1); nt.links.new(nz.outputs['Fac'], mixc.inputs[2])
    nt.links.new(mixc.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = 0.4
    m['cm_color'] = tuple(c * 0.7 for c in color)
    return m

# ---------- helpers ----------
def rest_co(body): return np.array([v.co[:] for v in body.data.vertices])

def group_sum(body, keys):
    names = [g.name for g in body.vertex_groups]
    hit = [any(k in n for k in keys) and n.startswith('DEF-') for n in names]
    w = np.zeros(len(body.data.vertices))
    for v in body.data.vertices:
        for g in v.groups:
            if hit[g.group]: w[v.index] += g.weight
    return w

def bone_axis(rig, a, b):
    h = np.array(rig.data.bones[a].head_local[:]); t = np.array(rig.data.bones[b].tail_local[:])
    return h, t

def band_bone(co, h, t, t0, t1, rmax):
    ax = t - h; L = np.linalg.norm(ax); ax = ax / L
    d = co - h; s = d @ ax / L
    r = np.linalg.norm(d - np.outer(d @ ax, ax), axis=1)
    return (s > t0) & (s < t1) & (r < rmax)

def shell(body, name, keep, offset, thick, mat, disp=0.0, disp_scale=0.06, sub=True):
    ob = body.copy(); ob.data = body.data.copy(); ob.name = name
    for c in body.users_collection: c.objects.link(ob)
    for m in list(ob.modifiers):
        if m.type == 'PARTICLE_SYSTEM': ob.modifiers.remove(m)
        elif m.type == 'SUBSURF' and not sub: ob.modifiers.remove(m)
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset
    bm.to_mesh(ob.data); bm.free()
    ob.data.materials.clear(); ob.data.materials.append(mat)
    for p in ob.data.polygons: p.material_index = 0
    s = ob.modifiers.new('sol', 'SOLIDIFY'); s.thickness = thick; s.offset = 1.0
    if disp:
        tex = bpy.data.textures.new(name + '_t', 'CLOUDS'); tex.noise_scale = disp_scale; tex.noise_depth = 2
        d = ob.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = disp; d.mid_level = 0.25; d.texture_coords = 'LOCAL'
    print('shell', name, 'verts', len(ob.data.vertices))
    return ob

def posed_co(body):
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    co = np.array([(body.matrix_world @ v.co)[:] for v in me.vertices]); ev.to_mesh_clear()
    return co

def bone_world(rig, name):
    pb = rig.pose.bones[name]; M = rig.matrix_world @ pb.matrix
    return M, rig.matrix_world @ pb.head, rig.matrix_world @ pb.tail

def _hull(P):
    P = sorted(set(map(tuple, np.round(P, 5))))
    if len(P) < 3: return np.array(P)
    def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo = []
    for p in P:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    up = []
    for p in reversed(P):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return np.array(lo[:-1] + up[:-1])

def _polar(H, c, K):
    th = np.linspace(0, 2 * np.pi, K, endpoint=False); R = np.zeros(K)
    A = H - c; B = np.roll(H, -1, axis=0) - c
    for k, t in enumerate(th):
        d = np.array([math.cos(t), math.sin(t)])
        # ray c + s d hits segment A + u (B - A)
        E = B - A
        den = d[0] * E[:, 1] - d[1] * E[:, 0]
        with np.errstate(divide='ignore', invalid='ignore'):
            s = (A[:, 0] * E[:, 1] - A[:, 1] * E[:, 0]) / den
            u = (A[:, 0] * d[1] - A[:, 1] * d[0]) / den
        ok = (np.abs(den) > 1e-9) & (s > 0) & (u >= -1e-6) & (u <= 1 + 1e-6)
        R[k] = s[ok].max() if ok.any() else 0.0
    return th, R

GHAGRA = dict(flare=0.16, front=0.06, pleats=11, fan=0.42, fan_hem=0.62, flutes=13, flute=0.042)

def dhoti(body, rig, mat, z_top=None, z_hem=0.36, K=128, levels=48, margin=(0.012, 0.03), seed=3, name='dhoti', cut='dhoti', shape=None):
    """Wrapped lower garment built around the posed legs (static for this pose).
    cut='dhoti': a man's dhoti, close round the legs with a bundle of pleats in front.  cut='ghagra': a woman's long
    wrapped skirt (antariya, worn like a ghagra), cut wide at the hem: close round the waist and hips, then flaring as
    a cone (GHAGRA['flare'] m wider all round at the hem, more in front) with soft flutes round the body and a fan of
    knife pleats tucked in at the navel that open toward the hem, so the legs walk and run inside it."""
    if cut == 'ghagra': return _ghagra(body, rig, mat, z_top, z_hem, K, levels, margin, seed, name, dict(GHAGRA, **(shape or {})))
    co = posed_co(body)
    arms = group_sum(body, ('arm', 'hand', 'f_', 'thumb', 'palm', 'shoulder'))
    co = co[arms < 0.3]
    _, ph, pt = bone_world(rig, 'DEF-spine.001')
    if z_top is None: z_top = ph.z + 0.02
    c = np.array([ph.x, ph.y])
    zs = np.linspace(z_top, z_hem, levels); rng = np.random.default_rng(seed)
    Rs = []; prev = None
    for i, z in enumerate(zs):
        f = i / (levels - 1)
        P = co[(np.abs(co[:, 2] - z) < 0.02)][:, :2]
        if len(P) >= 3:
            H = _hull(P); th, R = _polar(H, c, K)
        else: R = np.zeros(K)
        R = R + margin[0] + (margin[1] - margin[0]) * f
        if prev is not None: R = np.maximum(R, prev - 0.0035)
        prev = R.copy(); Rs.append(R)
    Rs = np.array(Rs)
    # smooth around and down
    for _ in range(3): Rs = (np.roll(Rs, 1, 1) + 2 * Rs + np.roll(Rs, -1, 1)) / 4
    th = np.linspace(0, 2 * np.pi, K, endpoint=False)
    front = -np.pi / 2                                   # -Y
    verts = []; uvs = []
    ph1, ph2 = rng.uniform(0, 6.28, 2)
    for i, z in enumerate(zs):
        f = i / (levels - 1)
        dfront = np.angle(np.exp(1j * (th - front)))
        fan = np.exp(-(dfront / 0.38) ** 2)             # pleat bundle at the front
        pleat = (0.004 + 0.012 * f) * np.sin(th * 17 + ph1 + 1.5 * np.sin(z * 9)) * (0.4 + 0.6 * f)
        pleat += fan * (0.006 + 0.022 * f) * np.sin(dfront * 46)
        pleat += 0.006 * f * np.sin(th * 5 + ph2 + z * 4)
        R = Rs[i] + pleat + fan * (0.006 + 0.02 * f)
        for k in range(K):
            verts.append((c[0] + R[k] * math.cos(th[k]), c[1] + R[k] * math.sin(th[k]), z))
            uvs.append((k / K * 6.0, 1 - f))
    faces = []
    for i in range(levels - 1):
        for k in range(K):
            a = i * K + k; b = i * K + (k + 1) % K
            faces.append((a, b, b + K, a + K))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices):
            u, v = uvs[vi]
            if vi % K == 0 and any(x % K == K - 1 for x in p.vertices): u = 6.0
            uv.data[li].uv = (u, v)
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat)
    ob.modifiers.new('sub', 'SUBSURF').render_levels = 2
    s = ob.modifiers.new('sol', 'SOLIDIFY'); s.thickness = 0.0025
    tex = bpy.data.textures.new(name + '_t', 'CLOUDS'); tex.noise_scale = 0.09; tex.noise_depth = 3
    d = ob.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = 0.012; d.mid_level = 0.3
    return ob

def _hull_rings(co, c, zs, K, margin):
    """Body radius (convex hull of the body slice, seen from c) at every level zs, plus margin (n levels, K)."""
    Rs = []
    for i, z in enumerate(zs):
        f = i / max(len(zs) - 1, 1)
        P = co[(np.abs(co[:, 2] - z) < 0.02)][:, :2]
        R = _polar(_hull(P), c, K)[1] if len(P) >= 3 else np.zeros(K)
        Rs.append(R + margin[0] + (margin[1] - margin[0]) * f)
    return np.array(Rs)

def _ghagra(body, rig, mat, z_top, z_hem, K, levels, margin, seed, name, G):
    co = posed_co(body)
    arms = group_sum(body, ('arm', 'hand', 'f_', 'thumb', 'palm', 'shoulder'))
    co = co[arms < 0.3]
    _, ph, pt = bone_world(rig, 'DEF-spine.001')
    if z_top is None: z_top = ph.z + 0.02
    c = np.array([ph.x, ph.y]); rng = np.random.default_rng(seed)
    zh = 0.5 * (bone_world(rig, 'DEF-thigh.L')[1].z + bone_world(rig, 'DEF-thigh.R')[1].z)      # hip joints
    zs = np.linspace(z_top, z_hem, levels); th = np.linspace(0, 2 * np.pi, K, endpoint=False)
    Rb = _hull_rings(co, c, zs, K, (margin[0], margin[0] + 0.006))
    for _ in range(3): Rb = (np.roll(Rb, 1, 1) + 2 * Rb + np.roll(Rb, -1, 1)) / 4
    # the widest ring round the hips (seat and belly) sets the top of the cone
    top = [i for i, z in enumerate(zs) if zh - 0.16 < z < zh + 0.06]
    ih = max(top, key=lambda i: Rb[i].mean()) if top else 0
    Rhip = Rb[:ih + 1].max(0)
    front = -np.pi / 2                                     # the character faces -Y
    dfront = np.angle(np.exp(1j * (th - front)))
    ph1, ph2, ph3 = rng.uniform(0, 6.28, 3)
    verts, uvs = [], []
    for i, z in enumerate(zs):
        f = i / (levels - 1)
        if i <= ih: R = np.maximum(Rb[i], Rb[i - 1] - 0.0035) if i else Rb[i].copy(); s = 0.0
        else:
            s = (zs[ih] - z) / max(zs[ih] - z_hem, 1e-3)            # 0 at the hips, 1 at the hem
            cone = Rhip + (G['flare'] * (0.86 + 0.14 * np.cos(dfront) ** 2) + G['front'] * np.exp(-(dfront / 0.7) ** 2)) * s ** 1.15
            R = np.maximum(cone, Rb[i] + 0.012 * s)
        # knife pleats in front: tucked at the navel, a fan that opens toward the hem
        w = G['fan'] + (G['fan_hem'] - G['fan']) * s
        inside = np.abs(dfront) < w
        u = (dfront + w) / (2 * w) * G['pleats']; saw = u - np.floor(u)
        edge = np.clip(np.minimum(dfront + w, w - dfront) / 0.06, 0, 1)
        pleat = inside * edge * (0.004 + 0.016 * f) * (saw - 0.5) * 2
        # hanging folds round the rest of the skirt, growing with the flare: rounded crests, creased valleys, of uneven
        # depth, leaning a little as they fall
        x = 0.5 * G['flutes'] * (th + 0.10 * np.sin(2 * th + ph2) + 0.05 * np.sin(5 * th + ph3) + 0.04 * np.sin(3 * th + ph2) * f) + ph1 + 0.25 * f
        amp = (0.002 + G['flute'] * s ** 1.3) * np.clip(0.6 + 0.25 * np.sin(3 * th + ph2 + 0.6 * f) + 0.2 * np.sin(7 * th + ph3 - f), 0.2, 1.0)
        fl = (1 - inside * edge) * amp * (np.abs(np.sin(x)) - 0.64) * 2
        R = R + pleat + fl + inside * edge * 0.006 * (0.3 + f)
        for k in range(K):
            verts.append((c[0] + R[k] * math.cos(th[k]), c[1] + R[k] * math.sin(th[k]), z))
            uvs.append((k / K * 8.0, 1 - f))
    faces = []
    for i in range(levels - 1):
        for k in range(K):
            a = i * K + k; b = i * K + (k + 1) % K
            faces.append((a, b, b + K, a + K))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        for li, vi in zip(p.loop_indices, p.vertices):
            u, v = uvs[vi]
            if vi % K == 0 and any(x % K == K - 1 for x in p.vertices): u = 8.0
            uv.data[li].uv = (u, v)
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat); ob['cut'] = 'ghagra'
    ob.modifiers.new('sub', 'SUBSURF').render_levels = 2
    sd = ob.modifiers.new('sol', 'SOLIDIFY'); sd.thickness = 0.0025
    tex = bpy.data.textures.new(name + '_t', 'CLOUDS'); tex.noise_scale = 0.09; tex.noise_depth = 3
    d = ob.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = 0.006; d.mid_level = 0.3
    return ob

def cyl(p0, p1, r, mat, name='cyl', verts=16):
    p0 = V(p0); p1 = V(p1); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p0 + p1) / 2)
    ob = bpy.context.object; ob.name = name
    ob.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); ob.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return ob

def bow(center, up, fwd, mat, length=1.35, depth=0.22, name='bow'):
    """Recurve-ish bow as a bevelled curve; `up` along the bow, `fwd` = direction of the belly."""
    up = V(up).normalized(); fwd = V(fwd).normalized(); c = V(center)
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.013; cu.bevel_resolution = 4
    sp = cu.splines.new('NURBS'); n = 9; sp.points.add(n - 1)
    for i in range(n):
        t = i / (n - 1) * 2 - 1
        off = depth * (1 - t * t) - 0.05 * max(0, abs(t) - 0.8) / 0.2
        p = c + up * (t * length / 2) + fwd * off
        sp.points[i].co = (*p, 1); sp.points[i].radius = 1.0 - 0.55 * abs(t)
    sp.use_endpoint_u = True; sp.order_u = 4
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat)
    a = c + up * (length / 2) + fwd * (-0.05); b = c - up * (length / 2) + fwd * (-0.05)
    st = cyl(a, b, 0.0015, mat, name + '_string', 6)
    return ob, st

def quiver(top, bottom, leather, wood, feather, n=7, seed=2, name='quiver'):
    top = V(top); bottom = V(bottom); ax = (top - bottom).normalized()
    q = cyl(bottom, top, 0.036, leather, name, 20)
    rim = cyl(top - ax * 0.02, top + ax * 0.004, 0.039, leather, name + '_rim', 20)
    rng = np.random.default_rng(seed); out = [q, rim]
    side = ax.orthogonal().normalized(); side2 = ax.cross(side)
    for i in range(n):
        a = rng.uniform(0, 6.28); r = rng.uniform(0, 0.022)
        o = side * (r * math.cos(a)) + side2 * (r * math.sin(a))
        tilt = (side * rng.uniform(-.04, .04) + side2 * rng.uniform(-.04, .04))
        p0 = top + o - ax * 0.1; p1 = top + o + (ax + tilt).normalized() * rng.uniform(0.16, 0.24)
        out.append(cyl(p0, p1, 0.0038, wood, name + '_arrow', 6))
        out.append(cyl(p1 - (p1 - p0).normalized() * 0.09, p1 - (p1 - p0).normalized() * 0.01, 0.011, feather, name + '_fl', 5))
    return out


def _loft(rings, uvs_v, name, mat, closed=True, thick=0.004, sub=2, disp=0.0, disp_scale=0.04, ulen=3.0):
    K = len(rings[0]); verts = [tuple(p) for r in rings for p in r]; faces = []
    for i in range(len(rings) - 1):
        for k in range(K if closed else K - 1):
            a = i * K + k; b = i * K + (k + 1) % K
            faces.append((a, b, b + K, a + K))
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        wrap = closed and any(v % K == 0 for v in p.vertices) and any(v % K == K - 1 for v in p.vertices)
        for li, vi in zip(p.loop_indices, p.vertices):
            k = vi % K; u = (K if (wrap and k == 0) else k) / K * ulen
            uv.data[li].uv = (u, uvs_v[vi // K])
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(mat)
    if sub: 
        m = ob.modifiers.new('sub', 'SUBSURF'); m.render_levels = sub; m.levels = 1
    if thick:
        so = ob.modifiers.new('sol', 'SOLIDIFY'); so.thickness = thick; so.offset = 1.0
    if disp:
        tex = bpy.data.textures.new(name + '_t', 'CLOUDS'); tex.noise_scale = disp_scale; tex.noise_depth = 2
        d = ob.modifiers.new('disp', 'DISPLACE'); d.texture = tex; d.strength = disp; d.mid_level = 0.3
    return ob

def wrap_band(co, origin, n, e1, offsets, margins, mat, name, K=96, slab=0.012, thick=0.004, sub=2,
              jitter=0.0, wave=None, disp=0.0, disp_scale=0.04, seed=1, min_pts=6):
    """Taut band wrapped round a body part: convex hull of cross-sections on parallel planes."""
    origin = np.array(origin, float); n = np.array(n, float); n /= np.linalg.norm(n)
    e1 = np.array(e1, float); e1 -= n * (e1 @ n); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
    rel = co - origin; dn = rel @ n
    allP = rel[(dn > min(offsets) - slab) & (dn < max(offsets) + slab)]
    if len(allP) < min_pts: print('wrap_band', name, 'no points'); return None
    A2 = np.c_[allP @ e1, allP @ e2]; c2 = _hull(A2).mean(0)
    rng = np.random.default_rng(seed); rings = []; th = np.linspace(0, 2 * np.pi, K, endpoint=False)
    if np.isscalar(margins): margins = [margins] * len(offsets)
    prevR = None
    for off, mg in zip(offsets, margins):
        sel = np.abs(dn - off) < slab; P = rel[sel]
        if len(P) < min_pts:
            R = prevR.copy() if prevR is not None else np.full(K, 0.05)
        else:
            _, R = _polar(_hull(np.c_[P @ e1, P @ e2]), c2, K)
        prevR = R.copy()
        R = R + mg + (rng.uniform(-jitter, jitter) if jitter else 0)
        if wave: R = R + wave[0] * np.sin(th * wave[1] + rng.uniform(0, 6.28))
        rings.append([origin + off * n + (c2[0] + R[k] * math.cos(th[k])) * e1 + (c2[1] + R[k] * math.sin(th[k])) * e2 for k in range(K)])
    vs = [i / max(1, len(offsets) - 1) for i in range(len(offsets))]
    return _loft(rings, vs, name, mat, True, thick, sub, disp, disp_scale)

def P3(v): return np.array(v[:], float)

def skin_rings(body, origin, up, offsets, K=96, arms=('forearm', 'hand', 'f_', 'thumb', 'palm', 'upper_arm')):
    """How far the skin itself is from the axis (origin, up), all round, at each height: rays from outside inward onto the
    posed body without its arms.  -> (centre in the plane, R[ring][k], e1, e2)"""
    from mathutils.bvhtree import BVHTree
    aw = group_sum(body, arms); dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    ev = body.evaluated_get(dg); me = ev.to_mesh(); M = body.matrix_world
    vs = [M @ v.co for v in me.vertices]; fs = [tuple(p.vertices) for p in me.polygons if all(aw[i] < 0.5 for i in p.vertices)]
    ev.to_mesh_clear(); bvh = BVHTree.FromPolygons(vs, fs)
    n = np.array(up, float); n /= np.linalg.norm(n); o = np.array(origin, float)
    e1 = np.array((1.0, 0, 0)); e1 -= n * (e1 @ n); e1 /= np.linalg.norm(e1); e2 = np.cross(n, e1)
    P = np.array([v[:] for v in vs]) - o; q = np.abs(P @ n) < 0.02; q &= aw < 0.2; A = np.c_[P[q] @ e1, P[q] @ e2]
    c = (A.min(0) + A.max(0)) / 2 if len(A) else np.zeros(2)
    th = np.linspace(0, 2 * np.pi, K, endpoint=False); out = []
    for off in offsets:
        base = o + n * off + e1 * c[0] + e2 * c[1]; R = np.full(K, np.nan)
        for k in range(K):
            d = e1 * math.cos(th[k]) + e2 * math.sin(th[k]); h = bvh.ray_cast(V(base + d * 0.45), V(-d), 0.44)
            if h[0] is not None: R[k] = 0.45 - h[3]
        ok = ~np.isnan(R)
        if not ok.any(): return None
        R = np.interp(th, th[ok], R[ok], period=2 * np.pi); out.append(R)
    return c, np.array(out), e1, e2

def waist_wrap(body, origin, up, offsets, margins, mat, name='waist_sash', K=96, seed=1, tuck=0.006, thick=0.003, sub=2, disp=0.004,
               disp_scale=0.02, wave=0.0015, span=0.6, top=None):
    """A cloth wound round the waist that lies on the skin all round: every ring is the outline of the skin at its height
    plus its margin; only below the upper edge does the cloth span the hollow of the back (span: how much of it), and the
    upper edge itself goes `tuck` into the skin, so that no gap can open there from any side or when he bends.  (It was
    the hull of a slice of the body, and stood off the hips like the rim of a bucket.)  top: the upper edge of the cloth
    a belt lies on, so that the belt follows that cloth."""
    offsets = list(offsets) + [offsets[-1] + 0.004]; margins = list(margins) + [-tuck]
    r = skin_rings(body, origin, up, offsets, K)
    if r is None: print('waist_wrap', name, 'no skin'); return None
    c, Rs, e1, e2 = r; n = np.array(up, float); n /= np.linalg.norm(n); o = np.array(origin, float)
    th = np.linspace(0, 2 * np.pi, K, endpoint=False); rng = np.random.default_rng(seed); rings = []; m = len(offsets)
    for i, (off, mg) in enumerate(zip(offsets, margins)):
        R = Rs[i]
        _, RH = _polar(_hull(np.c_[R * np.cos(th), R * np.sin(th)]), np.zeros(2), K)
        t = min(1.0, ((offsets[-1] if top is None else top) - off) / 0.05); R = R + (np.maximum(RH, R) - R) * span * t
        if i < m - 2:
            for _ in range(3): R = np.maximum(R, (np.roll(R, 1) + 2 * R + np.roll(R, -1)) / 4)
            R = R + wave * np.sin(th * 9 + rng.uniform(0, 6.28)) * min(1.0, mg / 0.012)
        R = R + mg
        rings.append([o + off * n + (c[0] + R[k] * math.cos(th[k])) * e1 + (c[1] + R[k] * math.sin(th[k])) * e2 for k in range(K)])
    return _loft(rings, [i / (m - 1) for i in range(m)], name, mat, True, thick, sub, disp, disp_scale)

def edge_to_skin(bm, offset, extra=0.004):
    """A garment cut from the body's skin and pushed out by `offset`: every open edge gets a narrow hem turned back to the
    skin (and `extra` into it), so that no dark gap shows between the cloth and the body at the neck, the sleeves or the hem."""
    import bmesh
    bm.normal_update(); ed = [e for e in bm.edges if e.is_boundary]
    if not ed: return
    N = {v.index: v.normal.copy() for e in ed for v in e.verts}; bm.verts.index_update()
    N = {v: v.normal.copy() for e in ed for v in e.verts}; at = {v: v.co.copy() for v in N}
    r = bmesh.ops.extrude_edge_only(bm, edges=ed); new = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]
    import mathutils
    kd = mathutils.kdtree.KDTree(len(at)); L_ = list(at)
    for i, v in enumerate(L_): kd.insert(at[v], i)
    kd.balance()
    for v in new: v.co -= N[L_[kd.find(v.co)[1]]] * (offset + extra)

def dress_hero(body, rig):
    co = posed_co(body)
    arm = group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    gold = mat_gold(); leather = mat_leather()
    red = mat_cloth('SashRed', (0.22, 0.012, 0.012), weave=700, fold=0.5)
    saff = mat_cloth('Uttariya', (0.40, 0.11, 0.012), weave=700, fold=0.5)
    cream = mat_cloth('DhotiCream', (0.55, 0.47, 0.34), border=((0.16, 0.012, 0.012), (0.55, 0.30, 0.04)), weave=1400, fold=0.3)
    obs = []
    torso = co[arm < 0.35]
    _, s1h, s1t = bone_world(rig, 'DEF-spine.001'); up = P3(s1t - s1h); up /= np.linalg.norm(up)
    waist = P3(s1h) + up * 0.0
    obs.append(wrap_band(torso, waist, up, (1, 0, 0), np.linspace(-0.055, 0.055, 7), [0.008, 0.016, 0.019, 0.015, 0.019, 0.016, 0.008],
                         red, 'waist_sash', jitter=0.003, wave=(0.0015, 9), disp=0.006, disp_scale=0.02, thick=0.003))
    obs.append(wrap_band(torso, waist + up * 0.004, up, (1, 0, 0), [-0.017, -0.006, 0.006, 0.017], 0.024, leather, 'belt', thick=0.004, sub=1))
    # belt buckle
    _, sh_h, sh_t = bone_world(rig, 'DEF-shoulder.L'); _, th_h, _ = bone_world(rig, 'DEF-thigh.R')
    a = (P3(sh_h) + P3(sh_t)) / 2 + np.array([0, 0, 0.03]); b = P3(th_h) + np.array([-0.05, 0, 0.11])
    d = b - a; d[1] = 0; d /= np.linalg.norm(d); nrm = np.array([d[2], 0, -d[0]])
    _, nk_h, _ = bone_world(rig, 'DEF-spine.004')
    tors2 = torso[torso[:, 2] < nk_h.z + 0.035]
    obs.append(wrap_band(tors2, (a + b) / 2, nrm, d, np.linspace(-0.05, 0.05, 6), [0.004, 0.009, 0.011, 0.009, 0.011, 0.004],
                         saff, 'uttariya', jitter=0.002, wave=(0.001, 7), disp=0.005, disp_scale=0.025, thick=0.003, slab=0.014))
    for s in ('L', 'R'):
        own = group_sum(body, (f'upper_arm.{s}',)); ua = co[own > 0.5]
        _, h, _ = bone_world(rig, f'DEF-upper_arm.{s}'); _, _, t = bone_world(rig, f'DEF-upper_arm.{s}.001')
        h = P3(h); t = P3(t); ax = t - h
        obs.append(wrap_band(ua, h + ax * 0.50, ax, (0, 1, 0), [-0.020, -0.012, 0.0, 0.012, 0.020], [0.002, 0.006, 0.0085, 0.006, 0.002], gold, f'armlet_{s}', K=48, thick=0.003, slab=0.016))
        own = group_sum(body, (f'forearm.{s}',)); fa = co[own > 0.5]
        _, h, _ = bone_world(rig, f'DEF-forearm.{s}'); _, _, t = bone_world(rig, f'DEF-forearm.{s}.001')
        h = P3(h); t = P3(t); ax = t - h; Lf = np.linalg.norm(ax)
        obs.append(wrap_band(fa, h + ax * 0.70, ax, (0, 1, 0), np.linspace(-0.22, 0.22, 7) * Lf, 0.004, leather, f'bracer_{s}', K=48, thick=0.003, slab=0.018))
        for tt in (0.47, 0.93):
            obs.append(wrap_band(fa, h + ax * tt, ax, (0, 1, 0), [-0.007, 0.0, 0.007], [0.006, 0.009, 0.006], gold, f'bracer_rim_{s}', K=48, thick=0.002, slab=0.018))
    # neck torque
    neck = co[group_sum(body, ('spine.004', 'spine.005')) > 0.45]
    _, nh, nt_ = bone_world(rig, 'DEF-spine.004'); nax = P3(nt_ - nh); nax /= np.linalg.norm(nax)
    obs.append(wrap_band(neck, P3(nh) + nax * 0.022, nax + np.array([0, -0.35, 0]), (1, 0, 0), [-0.006, 0.0, 0.006], [0.004, 0.009, 0.004], gold, 'torque', K=64, thick=0.003, slab=0.014))
    obs.append(sim_dhoti(body, rig, cream, z_top=float(waist[2]) + 0.01))
    return [o for o in obs if o]

def back_gear(rig):
    """Quiver and bow on the back, placed from the posed chest bone."""
    M, h, t = bone_world(rig, 'DEF-spine.003')
    up = (t - h).normalized()
    back = V((0, 1, 0)); back = (back - up * back.dot(up)).normalized()
    right = V((-1, 0, 0)); right = (right - up * right.dot(up)).normalized()   # character faces -Y; its right is -X
    leather = mat_leather('QuiverLeather', (0.07, 0.03, 0.014)); wood = mat_wood()
    feather = mat_cloth('Feather', (0.6, 0.57, 0.5), weave=300)
    mid = h + up * 0.10 + back * 0.125 + right * 0.02
    ax = (up * 0.90 + right * 0.42).normalized()
    q = quiver(mid + ax * 0.26, mid - ax * 0.26, leather, wood, feather)
    bc = h + up * 0.06 + back * 0.115 - right * 0.03
    bax = (up * 0.9 - right * 0.40).normalized()
    b = bow(bc, bax, back, wood, length=1.25, depth=0.16)
    return q, b

def head_mask(body):
    return group_sum(body, ('spine.006', 'lip', 'nose', 'chin', 'jaw', 'cheek', 'temple', 'ear', 'brow', 'forehead', 'lid')) > 0.5

def turban(body, rig, mat, mat2=None, seed=4):
    co = posed_co(body); hd = co[head_mask(body)]
    _, h, t = bone_world(rig, 'DEF-spine.006'); h = P3(h); t = P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    side = np.array([1.0, 0, 0]); side -= ax * (side @ ax); side /= np.linalg.norm(side)
    obs = []
    def tilt(a_side, a_front=0.0):
        fr = np.cross(side, ax)
        n = ax + side * math.tan(math.radians(a_side)) + fr * math.tan(math.radians(a_front)); return n / np.linalg.norm(n)
    specs = [  # t along head bone, tilt side, tilt front (negative = front higher), half width, bulge
        (0.80, 0, -9, 0.032, 0.022), (0.87, 20, -6, 0.034, 0.036), (0.87, -20, -6, 0.034, 0.040),
        (0.92, 9, 5, 0.030, 0.042), (0.93, -7, -12, 0.028, 0.042)]
    for i, (tt, a, f, hw, bl) in enumerate(specs):
        offs = np.linspace(-hw, hw, 6)
        mg = [bl * (0.35 + 0.65 * math.sin(math.pi * (j + 0.5) / 6)) for j in range(6)]
        obs.append(wrap_band(hd, h + ax * (tt * Lh), tilt(a, f), side, offs, mg, mat2 if (mat2 and i == 2) else mat, f'turban_{i}', K=72,
                             slab=0.012, thick=0.0, sub=2, jitter=0.004, wave=(0.0012, 5), disp=0.004, disp_scale=0.015, seed=seed + i))
    # crown cap closing the top
    rings = []; K = 72; th = np.linspace(0, 2 * np.pi, K, endpoint=False); fr = np.cross(ax, side)
    c = h + ax * (0.97 * Lh) - fr * 0.012
    for r, up in ((0.100, 0.0), (0.097, 0.026), (0.076, 0.048), (0.040, 0.060), (0.0, 0.063)):
        rings.append([c + ax * up + (side * math.cos(a) * r * 0.90 + fr * math.sin(a) * r * 1.10) for a in th])
    obs.append(_loft(rings, [0, .25, .5, .75, 1], 'turban_cap', mat, True, 0.0, 2, 0.010, 0.03))
    return [o for o in obs if o]

def shawl(body, rig, mat, seed=5, name='shawl', under=None):
    """A thin cloth laid over both shoulders: one sheet across the back, up over the shoulders and down in front as two
    panels that leave the middle of the chest free, in long smooth folds that run the way the cloth hangs.  (It was a
    closed ring, wider and wider down to the elbows, with a lumpy surface: it looked like a sheep's fleece.)
    For every line of the cloth from hem to hem the body is cut lengthwise there and the hull of the cut is what the
    cloth hangs on."""
    co = posed_co(body)
    arm = group_sum(body, ('forearm', 'hand', 'f_', 'thumb', 'palm')); upper = group_sum(body, ('upper_arm',))
    head = head_mask(body)
    _, nh, nt = bone_world(rig, 'DEF-spine.004'); _, s2h, _ = bone_world(rig, 'DEF-spine.002'); _, s1h, _ = bone_world(rig, 'DEF-spine.001')
    shs = [bone_world(rig, 'DEF-upper_arm.' + s)[1] for s in 'LR']
    half = abs(shs[0].x - shs[1].x) / 2; cx = (shs[0].x + shs[1].x) / 2; zs_ = (shs[0].z + shs[1].z) / 2
    sel = (arm < 0.2) & (~head) & ((upper < 0.5) | (co[:, 2] > zs_ - 0.07))
    P = co[sel]
    if under is not None: P = np.concatenate([P, under[under[:, 2] > s2h.z - 0.2]])
    neck = co[(~head) & (np.abs(co[:, 2] - (nh.z + 0.02)) < 0.012) & (np.abs(co[:, 0] - cx) < 0.12) & (upper < 0.1)]
    xn = (np.abs(neck[:, 0] - cx).max() if len(neck) else 0.055) + 0.004
    P = P[(np.abs(P[:, 0] - cx) > xn * 0.8) | (P[:, 2] < nh.z + 0.004)]        # (behind the neck the cloth lies on the back, not up the neck; on the slope of the shoulder it lies on that)
    rng = np.random.default_rng(seed); obs_v, faces, uvs = [], [], []
    z_f = s1h.z + 0.05; z_b = s2h.z - 0.03; short = int(rng.integers(0, 2)) * 2 - 1; by = rng.uniform(0.06, 0.14)          # (one end hangs lower than the other)
    wide = under is not None and len(under) > 0               # over a blouse it covers the blouse's shoulder opening too
    xo = half + (0.046 if wide else 0.022)
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    skin = BVHTree.FromPolygons([body.matrix_world @ v.co for v in me.vertices], [tuple(p.vertices) for p in me.polygons if all(arm[i] < 0.5 for i in p.vertices)])
    ev.to_mesh_clear(); clear = 0.014 if wide else 0.004
    NU, NS = 34, 44; ph = rng.uniform(0, 6.28, 4); k_f = rng.integers(3, 5)
    def cut(x, lo_f, lo_b):
        """the line of the cloth at this x: front hem -> shoulder -> back hem, (y, z)"""
        S = P[np.abs(P[:, 0] - x) < 0.014][:, 1:]
        S = S[S[:, 1] > min(lo_f, lo_b) - 0.02]
        if len(S) < 5: return None
        H = _hull(S); top = H[np.argmax(H[:, 1])]; ym = top[0]
        out = []
        for side, lo in ((-1, lo_f), (1, lo_b)):
            zz = np.linspace(lo, top[1], 60); E = np.r_[H, H[:1]]; yy = []
            for z in zz:                                          # the hull's outline on this side at height z
                c = [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(E[:-1], E[1:]) if (a[1] - z) * (b[1] - z) <= 0 and abs(b[1] - a[1]) > 1e-9]
                yy.append((min(c) if side < 0 else max(c)) if c else np.nan)
            yy = np.array(yy); ok = ~np.isnan(yy); yy = np.interp(zz, zz[ok], yy[ok]) if ok.any() else np.full(60, ym)
            for i in range(58, -1, -1): yy[i] = min(yy[i], yy[i + 1] + 0.0) if side < 0 else max(yy[i], yy[i + 1])      # hangs, never tucks back in
            yy[-1] = ym; out.append(np.c_[yy, zz])
        L_ = np.r_[out[0], out[1][::-1][1:]]
        d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(L_, axis=0), axis=1))]; it = 59
        # the same share of the points in front and behind for every line: the folds keep their direction
        a = np.linspace(0, d[it], NS // 2 + 1); b = np.linspace(d[it], d[-1], NS // 2 + 1)[1:]; q = np.r_[a, b]
        return np.c_[np.interp(q, d, L_[:, 0]), np.interp(q, d, L_[:, 1])]
    xs = np.linspace(0, xo, 40); other = None
    for sg in (1, -1):
        prof = [cut(cx + sg * x, z_f + (by if sg == short else 0.0), z_b) for x in xs]
        good = [k for k, p_ in enumerate(prof) if p_ is not None]
        prof = np.array([prof[min(good, key=lambda g: abs(g - k))] for k in range(len(xs))])          # (x, s, yz)
        for _ in range(8): prof[1:-1] = (prof[:-2] + 2 * prof[1:-1] + prof[2:]) / 4
        G = np.zeros((NU, NS + 1, 3)); m = NS // 2; mid = np.zeros(NS + 1, bool)
        for j in range(NS + 1):
            f = j / m - 1                                         # -1 front hem, 0 on the shoulder, 1 back hem
            if f <= 0: x0 = xn + (0.040 - xn) * min(1, -f * 1.6) ** 1.5; x1 = xo + (0.66 * half - xo) * (-f) ** (1.6 if wide else 0.9)
            else: x0 = xn * math.sqrt(max(0.0, 1 - (f / 0.16) ** 2)); x1 = xo + (half * 0.92 - xo) * f ** 1.5
            mid[j] = f >= 0.16
            for i in range(NU):
                u = i / (NU - 1); x = x0 + (x1 - x0) * u; k = x / xo * (len(xs) - 1); a = min(int(k), len(xs) - 2)
                yz = prof[a, j] + (prof[a + 1, j] - prof[a, j]) * (k - a); G[i, j] = (cx + sg * x, yz[0], yz[1])
        for _ in range(4): G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4; G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4
        # nowhere nearer to the skin than a cloth is thick (round the nape the lines of the cloth cut through the neck)
        for _ in range(3):
            for i in range(NU):
                for j in range(NS + 1):
                    h = skin.find_nearest(V(G[i, j]))
                    if h[0] is None: continue
                    sd = (V(G[i, j]) - h[0]).dot(h[1])
                    if h[3] < 0.05 and sd < clear: G[i, j] += np.array((h[1] * (clear - sd))[:])
            G[1:-1] = (G[:-2] + 2 * G[1:-1] + G[2:]) / 4; G[:, 1:-1] = (G[:, :-2] + 2 * G[:, 1:-1] + G[:, 2:]) / 4
        tu = np.gradient(G, axis=0); ts = np.gradient(G, axis=1); N = np.cross(tu, ts); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-12
        if (N[:, m // 2, 1].mean()) > 0: N = -N                   # the front panel looks forward
        U = np.linspace(0, 1, NU)[:, None]; F = np.linspace(-1, 1, NS + 1)[None, :]
        w = np.sin(2 * np.pi * k_f * U + ph[0] + sg + 0.5 * np.sin(2.2 * F + ph[1])) + 0.35 * np.sin(2 * np.pi * (k_f * 2 + 1) * U + ph[2] + F)
        fold = (0.35 + 0.65 * np.abs(F)) * np.where(F > 0, np.clip(U * 5, 0, 1), 1.0)           # (still at the middle of the back: the halves meet there)
        G = G + N * (0.0085 + 0.0042 * (w + 1.0) * fold)[..., None]
        G[0, mid, 0] = cx                                         # the two halves are one cloth down the middle of the back
        if other is None: other = G[0, mid].copy()
        else: G[0, mid] = other
        base = len(obs_v); obs_v += [tuple(v) for v in G.reshape(-1, 3)]; W_ = NS + 1
        for i in range(NU - 1):
            for j in range(NS):
                q = [base + i * W_ + j, base + (i + 1) * W_ + j, base + (i + 1) * W_ + j + 1, base + i * W_ + j + 1]
                faces.append(q if sg < 0 else q[::-1]); u_ = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                u_ = [(a / (NU - 1) * 1.2, 1 - abs(b / m - 1)) for a, b in u_]; uvs += u_ if sg < 0 else u_[::-1]
    me = bpy.data.meshes.new(name); me.from_pydata(obs_v, [], faces); me.update(); uv = me.uv_layers.new(name='UVMap')
    for i, u in enumerate(uvs): uv.data[i].uv = u
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=[v for v in bm.verts if abs(v.co.x - cx) < 0.0015], dist=0.004)
    for f in bm.faces: f.smooth = True
    bm.to_mesh(me); bm.free(); me.materials.append(mat)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); ob['ry_smooth'] = 14
    so = ob.modifiers.new('sol', 'SOLIDIFY'); so.thickness = 0.0025; so.offset = -1.0
    return ob

def torso_sash(body, rig, mat, name='uttariya', width=0.05, side='L', margin=None, n=6, thick=0.003, disp=0.005, under=None):
    """A cloth band (or with a small width and margin, a cord) from one shoulder across the chest and back to the other hip."""
    co = posed_co(body)
    arm = group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    torso = co[arm < 0.35]
    o = 'R' if side == 'L' else 'L'; sx = 1 if side == 'L' else -1
    _, sh_h, sh_t = bone_world(rig, f'DEF-shoulder.{side}'); _, th_h, _ = bone_world(rig, f'DEF-thigh.{o}')
    a = (P3(sh_h) + P3(sh_t)) / 2 + np.array([0, 0, 0.03]); b = P3(th_h) + np.array([-0.05 * sx, 0, 0.11])
    d = b - a; d[1] = 0; d /= np.linalg.norm(d); nrm = np.array([d[2], 0, -d[0]])
    _, nk_h, _ = bone_world(rig, 'DEF-spine.004')
    tors2 = torso[torso[:, 2] < nk_h.z + 0.035]
    if under is not None: tors2 = np.concatenate([tors2, under])        # the blouse it is worn over
    offs = np.linspace(-width, width, n)
    mg = margin if margin is not None else [0.004 + 0.007 * math.sin(math.pi * (j + 0.5) / n) for j in range(n)]
    return wrap_band(tors2, (a + b) / 2, nrm, d, offs, mg, mat, name, jitter=0.002 if disp else 0.0, wave=(0.001, 7) if disp else None,
                     disp=disp, disp_scale=0.025, thick=thick, slab=0.014)

def dress_minister(body, rig):
    white = mat_cloth('ShawlWhite', (0.50, 0.45, 0.36), weave=1300, fold=0.4)
    saff = mat_cloth('TurbanSaffron', (0.46, 0.13, 0.015), weave=2600, fold=0.6, bump=0.5)
    obs = [torso_sash(body, rig, white, width=0.085)]
    base = turban(body, rig, saff)
    for o in base:
        if o.name != 'turban_0': bpy.data.objects.remove(o)
    obs.append(rope_turban(body, rig, saff, turns=9.0, r_rope=0.019))
    return obs

def spear(rig, hand='R', length=2.3, name='spear'):
    _, h, t = bone_world(rig, f'DEF-hand.{hand}')
    p = (h + t) / 2; p = V((p.x, p.y - 0.03, 0))
    wood = mat_wood('SpearWood', (0.10, 0.05, 0.02)); steel = mat_gold('SpearSteel', (0.55, 0.55, 0.56), 0.25)
    a = cyl(p, p + V((0, 0, length)), 0.016, wood, name, 10)
    bpy.ops.mesh.primitive_cone_add(vertices=10, radius1=0.035, depth=0.28, location=p + V((0, 0, length + 0.14)))
    tip = bpy.context.object; tip.scale = (1, 0.35, 1); tip.data.materials.append(steel); bpy.ops.object.shade_smooth()
    return [a, tip]

def dress_guard(body, rig, seed=1):
    co = posed_co(body)
    arm = group_sum(body, ('upper_arm', 'forearm', 'hand', 'f_', 'thumb', 'palm'))
    leather = mat_leather('GuardLeather', (0.09, 0.045, 0.02))
    blue = mat_cloth('GuardSash', (0.03, 0.06, 0.22), weave=700, fold=0.5)
    cloth = mat_cloth('GuardDhoti', (0.36, 0.13, 0.03), border=((0.05, 0.02, 0.01), (0.5, 0.3, 0.05)), weave=1400, fold=0.35)
    tur = mat_cloth('GuardTurban', (0.30, 0.03, 0.03), weave=2600, fold=0.6, bump=0.5)
    torso = co[arm < 0.35]
    _, s1h, s1t = bone_world(rig, 'DEF-spine.001'); up = P3(s1t - s1h); up /= np.linalg.norm(up); waist = P3(s1h)
    obs = [wrap_band(torso, waist, up, (1, 0, 0), np.linspace(-0.055, 0.055, 7), [0.008, 0.016, 0.019, 0.015, 0.019, 0.016, 0.008], blue, 'g_sash', jitter=0.003, disp=0.006, disp_scale=0.02, thick=0.003)]
    obs.append(torso_sash(body, rig, leather, 'g_strap', width=0.03))
    obs.append(dhoti(body, rig, cloth, z_top=float(waist[2]) + 0.01, seed=seed, name='g_dhoti'))
    base = turban(body, rig, tur)
    for o in base:
        if o.name != 'turban_0': bpy.data.objects.remove(o)
    obs.append(rope_turban(body, rig, tur, turns=7.0, r_rope=0.02, seed=seed))
    obs += spear(rig)
    return obs

def append_character(path):
    """Append a second character (body + rig) from another .blend; returns (body, rig)."""
    before = set(bpy.data.objects)
    with bpy.data.libraries.load(path, link=False) as (src, dst):
        dst.objects = [n for n in src.objects if n in ('mb_male', 'mb_male_rig')]
    new = [o for o in bpy.data.objects if o not in before]
    for o in new: bpy.context.scene.collection.objects.link(o)
    body = next(o for o in new if o.type == 'MESH'); rig = next(o for o in new if o.type == 'ARMATURE')
    return body, rig

def root_all(name='Root'):
    """Parent every top-level object to one empty so the whole character can be moved."""
    e = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o is not e and o.parent is None and o.type != 'CAMERA' and not o.get('is_root'): o.parent = e
    e['is_root'] = True
    return e

# ---------- cloth simulation ----------
def simulate(cloth_ob, body, pin_weights=None, frames=40, quality=6, bend=0.4, mass=0.25, dist=0.006, self_col=False, gravity=1.0):
    """Run Blender's cloth solver on cloth_ob against the posed body, then bake the result into the mesh."""
    sc = bpy.context.scene
    if not any(m.type == 'COLLISION' for m in body.modifiers):
        body.modifiers.new('col', 'COLLISION')
    body.collision.thickness_outer = 0.004; body.collision.thickness_inner = 0.01; body.collision.cloth_friction = 25
    others = [(m, m.show_viewport) for m in cloth_ob.modifiers]
    for m, _ in others: m.show_viewport = False
    if pin_weights is not None:
        vg = cloth_ob.vertex_groups.new(name='pin')
        for i, w in enumerate(pin_weights):
            if w > 0: vg.add([i], float(w), 'REPLACE')
    m = cloth_ob.modifiers.new('cloth', 'CLOTH'); s = m.settings
    s.quality = quality; s.mass = mass; s.tension_stiffness = 20; s.compression_stiffness = 20; s.shear_stiffness = 8
    s.bending_stiffness = bend; s.air_damping = 2.0; s.effector_weights.gravity = gravity
    if pin_weights is not None: s.vertex_group_mass = 'pin'
    cs = m.collision_settings; cs.use_collision = True; cs.distance_min = dist; cs.collision_quality = 3
    cs.use_self_collision = self_col; cs.self_distance_min = 0.004
    m.point_cache.frame_start = 1; m.point_cache.frame_end = frames
    for f in range(1, frames + 1): sc.frame_set(f)
    dg = bpy.context.evaluated_depsgraph_get(); ev = cloth_ob.evaluated_get(dg); me = ev.to_mesh()
    co = [v.co.copy() for v in me.vertices]; ev.to_mesh_clear()
    cloth_ob.modifiers.remove(m)
    assert len(co) == len(cloth_ob.data.vertices), (len(co), len(cloth_ob.data.vertices))
    for v, c in zip(cloth_ob.data.vertices, co): v.co = c
    for mm, sv in others: mm.show_viewport = sv
    sc.frame_set(1)
    return cloth_ob

def sim_dhoti(body, rig, mat, **kw):
    if kw.get('cut') == 'ghagra':          # its folds are cut into it: a solver run lets the flare fall into a tube
        return dhoti(body, rig, mat, K=240, levels=56, **kw)
    levels = 56; K = 144
    ob = dhoti(body, rig, mat, K=K, levels=levels, **kw)
    for m in ob.modifiers:
        if m.type == 'DISPLACE': m.strength = 0.004
    pins = [1.0 if i < 3 * K else 0.0 for i in range(len(ob.data.vertices))]
    simulate(ob, body, pins, frames=35, bend=0.25)
    return ob

def rope_turban(body, rig, mat, turns=8.0, r_rope=0.017, seed=4, name='turban_rope'):
    """Turban as a long twisted cloth rope wound round the posed head."""
    co = posed_co(body); hd = co[head_mask(body)]
    _, h, t = bone_world(rig, 'DEF-spine.006'); h = P3(h); t = P3(t); ax = t - h; Lh = np.linalg.norm(ax); ax /= Lh
    side = np.array([1.0, 0, 0]); side -= ax * (side @ ax); side /= np.linalg.norm(side); fr = np.cross(ax, side)   # fr = back
    rel = hd - h; hgt = rel @ ax
    K = 72; ths = np.linspace(0, 2 * np.pi, K, endpoint=False)
    tl = np.linspace(0.62, 0.96, 8); Rtab = []
    cen = None
    for tt in tl:
        P = rel[np.abs(hgt - tt * Lh) < 0.014]
        P2 = np.c_[P @ side, P @ fr]
        if cen is None: cen = _hull(rel[np.abs(hgt - 0.8 * Lh) < 0.02] @ np.c_[side, fr]).mean(0)
        if len(P2) < 6: Rtab.append(Rtab[-1] * 0.8); continue
        _, R = _polar(_hull(P2), cen, K); Rtab.append(R)
    Rtab = np.array(Rtab)
    def Rat(tt, th):
        i = np.clip((tt - tl[0]) / (tl[-1] - tl[0]) * (len(tl) - 1), 0, len(tl) - 1.001); i0 = int(i); f = i - i0
        k = (th % (2 * np.pi)) / (2 * np.pi) * K; k0 = int(k) % K; k1 = (k0 + 1) % K; g = k - int(k)
        a = Rtab[i0, k0] * (1 - g) + Rtab[i0, k1] * g; b = Rtab[i0 + 1, k0] * (1 - g) + Rtab[i0 + 1, k1] * g
        return a * (1 - f) + b * f
    rng = np.random.default_rng(seed); pts = []; N = int(turns * 40); U = turns * 2 * np.pi
    ph = rng.uniform(0, 6.28)
    for i in range(N + 1):
        q = i / N; u = q * U
        tt = 0.80 + 0.17 * q + 0.085 * (1 - 0.6 * q) * math.sin(u * 0.5 + ph + 2.0 * q)      # crossing wraps
        tt_front_lift = 0.05 * max(0.0, -math.sin(u))                                       # keep brows clear at the front
        tt = max(tt + tt_front_lift, 0.80 + 0.05 * max(0.0, -math.sin(u)))
        shrink = 1.0 if q < 0.8 else 1.0 - 0.75 * ((q - 0.8) / 0.2) ** 1.2
        Rr = (Rat(min(tt, 0.96), u) + 0.012) * shrink + r_rope * 0.9 + 0.012 * q
        p = h + ax * (tt * Lh + (0.03 * ((q - 0.8) / 0.2) if q > 0.8 else 0)) + side * (cen[0] + Rr * math.cos(u)) + fr * (cen[1] + Rr * math.sin(u))
        pts.append(p)
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r_rope; cu.bevel_resolution = 5; cu.use_fill_caps = True
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1); sp.points[i].radius = 1.0 + 0.12 * math.sin(i * 0.9)
    sp.use_endpoint_u = True; sp.order_u = 4; sp.resolution_u = 4
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob); cu.materials.append(mat)
    return ob
