"""Realism layer for the city: photo textures (CC0, ambientCG / Poly Haven) on the procedural materials,
real tree models (ez-tree, MIT) with leaf-card foliage, an HDRI sky, and street dressing helpers."""
import bpy, json, gzip, math, random, os, numpy as np, mathutils
ROOT = os.path.dirname(os.path.abspath(__file__)) + '/'; TEX = ROOT + 'tex/'; TREE = ROOT + 'tree/'
RR = random.Random(11)
_IM = {}
def img(path, cs='sRGB'):
    if path not in _IM:
        im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = cs; _IM[path] = im
    return _IM[path]
_MEAN = {}
def mean_lum(path):
    """Average brightness of a texture (linear), so a multiply by it can be made neutral."""
    if path not in _MEAN:
        c = img(path).copy(); c.scale(64, 64); a = np.empty(64 * 64 * 4, dtype=np.float32); c.pixels.foreach_get(a); bpy.data.images.remove(c)
        a = a.reshape(-1, 4)[:, :3]; lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
        _MEAN[path] = float((lin * np.array([0.2126, 0.7152, 0.0722])).sum(axis=1).mean())
    return _MEAN[path]
def _n(nt, t, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    return n
def _pos_vec(nt, scale, rot=(0, 0, 0)):
    g = _n(nt, 'ShaderNodeNewGeometry'); mp = _n(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = scale if isinstance(scale, tuple) else (scale,) * 3
    mp.inputs['Rotation'].default_value = rot; nt.links.new(g.outputs['Position'], mp.inputs['Vector']); return mp.outputs[0]

def photo(m, file, scale=0.5, gain=1.0, bump=0.25, dist=0.02, lum=True, fac=1.0, vec=None, streaks=0.0, rough=None):
    """Multiply a box-projected photo texture into the base colour of an existing material and add its relief as bump."""
    nt = m.node_tree; pr = nt.nodes['Principled BSDF']; L = nt.links
    base = pr.inputs['Base Color'].links[0].from_socket if pr.inputs['Base Color'].links else None
    t = _n(nt, 'ShaderNodeTexImage', projection='BOX'); t.projection_blend = 0.25; t.image = img(TEX + file)
    L.new(vec or _pos_vec(nt, scale), t.inputs['Vector'])
    src = t.outputs['Color']
    bw = _n(nt, 'ShaderNodeRGBToBW'); L.new(src, bw.inputs[0])
    if lum: src = bw.outputs[0]
    g = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); g.inputs[0].default_value = 1.0; L.new(src, g.inputs[1]); gain = gain / max(mean_lum(TEX + file), 0.02); g.inputs[2].default_value = (gain, gain, gain, 1)
    if base is None:
        rgb = _n(nt, 'ShaderNodeRGB'); rgb.outputs[0].default_value = pr.inputs['Base Color'].default_value; base = rgb.outputs[0]
    mx = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); mx.inputs[0].default_value = fac; L.new(base, mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2]); last = mx.outputs[0]
    if streaks:   # rain streaks: dark vertical runs under eaves
        gg = _n(nt, 'ShaderNodeNewGeometry'); mp = _n(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.7, 1.7, 0.16); L.new(gg.outputs['Position'], mp.inputs['Vector'])
        no = _n(nt, 'ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 8; no.inputs['Roughness'].default_value = 0.7; L.new(mp.outputs[0], no.inputs['Vector'])
        mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[1].default_value = 0.5; mr.inputs[2].default_value = 0.8; mr.inputs[3].default_value = 1.0; mr.inputs[4].default_value = 1.0 - streaks; L.new(no.outputs['Fac'], mr.inputs[0])
        m2 = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); m2.inputs[0].default_value = 1.0; L.new(last, m2.inputs[1]); L.new(mr.outputs[0], m2.inputs[2]); last = m2.outputs[0]
    L.new(last, pr.inputs['Base Color'])
    if bump:
        prev = pr.inputs['Normal'].links[0].from_socket if pr.inputs['Normal'].links else None
        b = _n(nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = bump; b.inputs['Distance'].default_value = dist; L.new(bw.outputs[0], b.inputs['Height'])
        if prev: L.new(prev, b.inputs['Normal'])
        L.new(b.outputs[0], pr.inputs['Normal'])
    if rough is not None:
        mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = rough[0]; mr.inputs[4].default_value = rough[1]; L.new(bw.outputs[0], mr.inputs[0]); L.new(mr.outputs[0], pr.inputs['Roughness'])
    return m

def _slope_vec(nt, along=1.6, across=1.2):
    """Texture vector for roofs: x runs down the slope (world Z), y runs along the eave."""
    g = _n(nt, 'ShaderNodeNewGeometry'); up = _n(nt, 'ShaderNodeCombineXYZ'); up.inputs[2].default_value = 1.0
    cr = _n(nt, 'ShaderNodeVectorMath', operation='CROSS_PRODUCT'); nt.links.new(g.outputs['Normal'], cr.inputs[0]); nt.links.new(up.outputs[0], cr.inputs[1])
    nm = _n(nt, 'ShaderNodeVectorMath', operation='NORMALIZE'); nt.links.new(cr.outputs[0], nm.inputs[0])
    dt = _n(nt, 'ShaderNodeVectorMath', operation='DOT_PRODUCT'); nt.links.new(g.outputs['Position'], dt.inputs[0]); nt.links.new(nm.outputs[0], dt.inputs[1])
    sx = _n(nt, 'ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'], sx.inputs[0])
    a = _n(nt, 'ShaderNodeMath', operation='MULTIPLY'); a.inputs[1].default_value = along; nt.links.new(sx.outputs['Z'], a.inputs[0])
    b = _n(nt, 'ShaderNodeMath', operation='MULTIPLY'); b.inputs[1].default_value = across; nt.links.new(dt.outputs['Value'], b.inputs[0])
    c = _n(nt, 'ShaderNodeCombineXYZ'); nt.links.new(a.outputs[0], c.inputs[0]); nt.links.new(b.outputs[0], c.inputs[1])
    return c.outputs[0], sx.outputs['Z']

def thatch(m):
    """Straw thatch: long streaks down the slope, horizontal courses, weathered patches."""
    nt = m.node_tree; pr = nt.nodes['Principled BSDF']; L = nt.links
    vec, z = _slope_vec(nt, 0.45, 2.2)
    base = pr.inputs['Base Color'].links[0].from_socket
    t = _n(nt, 'ShaderNodeTexImage'); t.image = img(TEX + 'WoodFloor050_Color.jpg'); L.new(vec, t.inputs['Vector']); bw = _n(nt, 'ShaderNodeRGBToBW'); L.new(t.outputs['Color'], bw.inputs[0])
    vec2, _ = _slope_vec(nt, 3.0, 55.0); no = _n(nt, 'ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 1.0; no.inputs['Detail'].default_value = 6; no.inputs['Roughness'].default_value = 0.75; L.new(vec2, no.inputs['Vector'])
    ad = _n(nt, 'ShaderNodeMath', operation='ADD'); L.new(bw.outputs[0], ad.inputs[0]); L.new(no.outputs['Fac'], ad.inputs[1])
    mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[1].default_value = 0.55; mr.inputs[2].default_value = 1.35; mr.inputs[3].default_value = 0.45; mr.inputs[4].default_value = 1.5; L.new(ad.outputs[0], mr.inputs[0])
    # courses: a darker line every ~0.38 m of height where one layer of straw ends over the next
    fr = _n(nt, 'ShaderNodeMath', operation='FRACT'); mz = _n(nt, 'ShaderNodeMath', operation='MULTIPLY'); mz.inputs[1].default_value = 2.6; L.new(z, mz.inputs[0]); L.new(mz.outputs[0], fr.inputs[0])
    cr = _n(nt, 'ShaderNodeMapRange'); cr.inputs[1].default_value = 0.0; cr.inputs[2].default_value = 0.22; cr.inputs[3].default_value = 0.55; cr.inputs[4].default_value = 1.0; L.new(fr.outputs[0], cr.inputs[0])
    m1 = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); m1.inputs[0].default_value = 1.0; L.new(base, m1.inputs[1]); L.new(mr.outputs[0], m1.inputs[2])
    m2 = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); m2.inputs[0].default_value = 1.0; L.new(m1.outputs[0], m2.inputs[1]); L.new(cr.outputs[0], m2.inputs[2])
    L.new(m2.outputs[0], pr.inputs['Base Color'])
    h = _n(nt, 'ShaderNodeMath', operation='ADD'); L.new(ad.outputs[0], h.inputs[0]); L.new(fr.outputs[0], h.inputs[1])
    b = _n(nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = 0.9; b.inputs['Distance'].default_value = 0.05; L.new(h.outputs[0], b.inputs['Height']); L.new(b.outputs[0], pr.inputs['Normal'])
    pr.inputs['Roughness'].default_value = 0.92
    try: pr.inputs['Sheen Weight'].default_value = 0.3
    except Exception: pass

def upgrade(M):
    P = 'PaintedPlaster017_Color.jpg'; S = 'sand_albedo.jpg'
    photo(M['mud'], P, 0.45, 1.0, bump=0.45, dist=0.03, streaks=0.3)
    photo(M['lime'], P, 0.35, 1.0, bump=0.35, dist=0.02, streaks=0.28)
    photo(M['ochre'], P, 0.35, 1.0, bump=0.3, dist=0.02, streaks=0.2)
    photo(M['brick'], P, 0.6, 1.0, bump=0.35, dist=0.02, streaks=0.3)
    photo(M['timber'], 'Wood049_Color.jpg', 0.9, 1.0, bump=0.5, dist=0.01)
    photo(M['street'], S, 0.33, 1.05, bump=0.5, dist=0.02)
    for k, sc in (('road', 0.21), ('yard', 0.27), ('sand', 0.19)): photo(M[k], S, sc, 1.0, bump=0.4, dist=0.02)
    photo(M['ground'], S, 0.11, 1.0, bump=0.3, dist=0.05)
    photo(M['earthwork'], S, 0.4, 1.0, bump=0.5, dist=0.03)
    photo(M['cloth'], 'wool_albedo.jpg', 7.0, 1.0, bump=0.25, dist=0.002)
    photo(M['pot'], P, 2.0, 1.0, bump=0.2, dist=0.004)
    thatch(M['thatch'])
    # cloth lets some light through, so awnings glow from below
    cl = M['cloth']; nt = cl.node_tree; pr = nt.nodes['Principled BSDF']; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    tr = _n(nt, 'ShaderNodeBsdfTranslucent'); nt.links.new(pr.inputs['Base Color'].links[0].from_socket, tr.inputs['Color'])
    ms = _n(nt, 'ShaderNodeMixShader'); ms.inputs[0].default_value = 0.35; nt.links.new(pr.outputs[0], ms.inputs[1]); nt.links.new(tr.outputs[0], ms.inputs[2]); nt.links.new(ms.outputs[0], out.inputs['Surface'])

# ---------------------------------------------------------------- trees
_TREES = None
def _mesh(name, d, scale, uvname='UVMap'):
    p = np.array(d['p'], dtype=np.float32).reshape(-1, 3); idx = np.array(d['i'], dtype=np.int32).reshape(-1, 3)
    v = np.stack([p[:, 0], -p[:, 2], p[:, 1]], axis=1) * scale
    me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], idx.tolist()); me.update()
    uv = np.array(d['uv'], dtype=np.float32).reshape(-1, 2); l = me.uv_layers.new(name=uvname)
    li = np.zeros(len(me.loops), dtype=np.int32); me.loops.foreach_get('vertex_index', li); l.data.foreach_set('uv', uv[li].ravel())
    for pl in me.polygons: pl.use_smooth = True
    return me

def leaf_mat(name, file, tint=(1, 1, 1), sat=1.0, val=1.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']; out = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    t = _n(nt, 'ShaderNodeTexImage'); t.image = img(TREE + 'tex/' + file); t.extension = 'CLIP'
    oi = _n(nt, 'ShaderNodeObjectInfo'); hs = _n(nt, 'ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat
    mr = _n(nt, 'ShaderNodeMapRange'); mr.inputs[3].default_value = 0.47; mr.inputs[4].default_value = 0.53; nt.links.new(oi.outputs['Random'], mr.inputs[0]); nt.links.new(mr.outputs[0], hs.inputs['Hue'])
    mv = _n(nt, 'ShaderNodeMapRange'); mv.inputs[3].default_value = 0.75 * val; mv.inputs[4].default_value = 1.15 * val; nt.links.new(oi.outputs['Random'], mv.inputs[0]); nt.links.new(mv.outputs[0], hs.inputs['Value'])
    mt = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); mt.inputs[0].default_value = 1.0; nt.links.new(t.outputs['Color'], mt.inputs[1]); mt.inputs[2].default_value = (*tint, 1)
    nt.links.new(mt.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], pr.inputs['Base Color']); pr.inputs['Roughness'].default_value = 0.55
    tr = _n(nt, 'ShaderNodeBsdfTranslucent'); nt.links.new(hs.outputs[0], tr.inputs['Color'])
    ms = _n(nt, 'ShaderNodeMixShader'); ms.inputs[0].default_value = 0.4; nt.links.new(pr.outputs[0], ms.inputs[1]); nt.links.new(tr.outputs[0], ms.inputs[2])
    tp = _n(nt, 'ShaderNodeBsdfTransparent'); ma = _n(nt, 'ShaderNodeMixShader'); nt.links.new(t.outputs['Alpha'], ma.inputs[0]); nt.links.new(tp.outputs[0], ma.inputs[1]); nt.links.new(ms.outputs[0], ma.inputs[2])
    nt.links.new(ma.outputs[0], out.inputs['Surface'])
    return m

def bark_mat(name, kind='oak', tint=(0.8, 0.72, 0.62), vscale=(1.0, 4.0)):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    uv = _n(nt, 'ShaderNodeUVMap'); mp = _n(nt, 'ShaderNodeMapping'); mp.inputs['Scale'].default_value = (vscale[0], vscale[1], 1); nt.links.new(uv.outputs[0], mp.inputs['Vector'])
    c = _n(nt, 'ShaderNodeTexImage'); c.image = img(TREE + 'tex/%s_color.jpg' % kind); nt.links.new(mp.outputs[0], c.inputs['Vector'])
    mt = _n(nt, 'ShaderNodeMixRGB', blend_type='MULTIPLY'); mt.inputs[0].default_value = 1.0; nt.links.new(c.outputs['Color'], mt.inputs[1]); mt.inputs[2].default_value = (*tint, 1); nt.links.new(mt.outputs[0], pr.inputs['Base Color'])
    r = _n(nt, 'ShaderNodeTexImage'); r.image = img(TREE + 'tex/%s_rough.jpg' % kind, 'Non-Color'); nt.links.new(mp.outputs[0], r.inputs['Vector']); nt.links.new(r.outputs['Color'], pr.inputs['Roughness'])
    bw = _n(nt, 'ShaderNodeRGBToBW'); nt.links.new(c.outputs['Color'], bw.inputs[0]); b = _n(nt, 'ShaderNodeBump'); b.inputs['Strength'].default_value = 0.8; b.inputs['Distance'].default_value = 0.03
    nt.links.new(bw.outputs[0], b.inputs['Height']); nt.links.new(b.outputs[0], pr.inputs['Normal'])
    return m

def tree_lib():
    """Tree models (trunk mesh, leaf mesh) in metres.  Leaf cards carry photographed sprigs; ash sprigs read as neem / tamarind."""
    global _TREES
    if _TREES: return _TREES
    bark = bark_mat('bark_oak', 'oak'); bark2 = bark_mat('bark_willow', 'willow', (0.7, 0.62, 0.52))
    lm = {'ash': leaf_mat('leaf_neem', 'leaf_ash.png', (0.75, 0.95, 0.6), 1.0, 0.85), 'oak': leaf_mat('leaf_fig', 'leaf_oak.png', (0.62, 0.85, 0.5), 0.95, 0.75), 'aspen': leaf_mat('leaf_dry', 'leaf_aspen.png', (0.8, 0.9, 0.45), 0.8, 0.8)}
    spec = [('tree_Oak_Large_23399.json', 0.135, 'ash', bark), ('tree_Oak_Large_7.json', 0.125, 'oak', bark2), ('tree_Oak_Medium_35729.json', 0.16, 'ash', bark), ('tree_Oak_Medium_11.json', 0.15, 'oak', bark2),
            ('tree_Ash_Large_29919.json', 0.13, 'ash', bark), ('tree_Ash_Medium_36330.json', 0.14, 'ash', bark2), ('tree_Ash_Small_26867.json', 0.15, 'ash', bark), ('tree_Bush_1_45590.json', 0.12, 'ash', bark)]
    _TREES = []
    for f, sc, lf, bk in spec:
        d = json.load(gzip.open(TREE + f + '.gz', 'rt')); tm = _mesh('trunk_' + f[5:-5], d['branches'], sc); tm.materials.append(bk)
        lv = _mesh('leaves_' + f[5:-5], d['leaves'], sc); lv.materials.append(lm[lf]); _TREES.append((tm, lv))
    return _TREES

def put_tree(x, y, s=1.0, k=None, rot=None, z=0.0):
    lib = tree_lib(); k = RR.randrange(len(lib) - 1) if k is None else k; tm, lv = lib[k]; rot = RR.uniform(0, 6.283) if rot is None else rot
    M = mathutils.Matrix.Translation((x, y, z)) @ mathutils.Matrix.Rotation(rot, 4, 'Z') @ mathutils.Matrix.Scale(s, 4); obs = []
    for me in (tm, lv):
        o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); o.matrix_world = M; obs.append(o)
    return obs

def plant(trees):
    """Instances of the tree models at the positions the city generator chose (x, y, size, r1, r2)."""
    lib = tree_lib(); n = len(lib) - 1
    for (x, y, s, r1, r2) in trees:
        k = int(r1 * n) % n; put_tree(x, y, 0.62 * s * (0.85 + 0.3 * r2), k, r2 * 6.283)
    print('  trees', len(trees))

# ---------------------------------------------------------------- sky
def sky_hdri(file='industrial_sunset_puresky_2k.hdr', az=240.0, strength=1.0, sun_u=0.602, sat=1.0):
    az = float(os.environ.get('HAZ', az))          # HAZ turns the sky picture on its own (the sun lamp keeps AZ)
    """HDRI sky, turned so that its sun sits at compass azimuth `az` (direction the light comes from)."""
    sc = bpy.context.scene; w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    tc = _n(nt, 'ShaderNodeTexCoord'); mp = _n(nt, 'ShaderNodeMapping'); env = _n(nt, 'ShaderNodeTexEnvironment'); env.image = img(TEX + file, 'Linear Rec.709')
    ah = math.degrees(math.atan2(math.sin((sun_u - 0.5) * 2 * math.pi), -math.cos((sun_u - 0.5) * 2 * math.pi)))    # angle of the HDRI sun in the XY plane
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(ah - (90.0 - az)))
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], env.inputs['Vector'])
    hs = _n(nt, 'ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = sat; nt.links.new(env.outputs[0], hs.inputs['Color']); nt.links.new(hs.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    return w
