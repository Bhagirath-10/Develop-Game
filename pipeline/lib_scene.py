import bpy, math, mathutils, os

def setup_cycles(spp=64, w=1280, h=720):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp
    sc.cycles.use_denoising = True; sc.cycles.use_adaptive_sampling = True
    sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 3; sc.cycles.glossy_bounces = 3
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    try: sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception as e: print('look', e)
    sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 92
    return sc

def sky(elev=35, rot=140, strength=0.3, sun_int=1.0, air=1.0, dust=2.0):
    sc = bpy.context.scene
    w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True
    nt = w.node_tree; bg = nt.nodes['Background']
    s = nt.nodes.new('ShaderNodeTexSky'); s.sky_type = 'NISHITA'
    s.sun_elevation = math.radians(elev); s.sun_rotation = math.radians(rot); s.sun_intensity = sun_int
    s.air_density = air; s.dust_density = dust; s.sun_size = math.radians(1.5)
    nt.links.new(s.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = strength
    return s

def camera(pos, tgt, lens=50, fstop=None, focus=None):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('Cam'); co = bpy.data.objects.new('Cam', cam); sc.collection.objects.link(co); sc.camera = co
    cam.lens = lens; cam.sensor_width = 36; cam.clip_start = 0.05; cam.clip_end = 300
    co.location = pos
    d = mathutils.Vector(tgt) - mathutils.Vector(pos)
    co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    if fstop:
        cam.dof.use_dof = True; cam.dof.aperture_fstop = fstop
        cam.dof.focus_distance = focus if focus else d.length
    return co

def set_skin(body, color):
    n = 0
    for s in body.material_slots:
        nt = s.material.node_tree
        for node in nt.nodes:
            if node.name in ('skin_color', 'nails_natural_color') and node.type == 'RGB':
                node.outputs[0].default_value = (*color, 1); n += 1
    print('skin nodes set', n)

def hair_mat(name, melanin=0.92, red=0.3, rough=0.35, color=None):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); h = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
    h.parametrization = 'MELANIN'; h.inputs['Melanin'].default_value = melanin; h.inputs['Melanin Redness'].default_value = red
    h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = 0.4
    h.inputs['Random Color'].default_value = 0.15; h.inputs['Random Roughness'].default_value = 0.2
    if color:
        h.parametrization = 'COLOR'; h.inputs['Color'].default_value = (*color, 1)
    nt.links.new(h.outputs[0], out.inputs[0])
    return m

def vg_weights(body, name):
    import numpy as np
    idx = body.vertex_groups[name].index
    w = np.zeros(len(body.data.vertices))
    for v in body.data.vertices:
        for g in v.groups:
            if g.group == idx: w[v.index] = g.weight
    return w

def beard_group(body, name='cm_beard', moustache=True):
    """Beard / moustache area from measured face landmarks (rest pose, face looks to -Y)."""
    import numpy as np
    me = body.data
    names = [g.name for g in body.vertex_groups]
    nose = np.zeros(len(me.vertices)); lip = np.zeros(len(me.vertices))
    for v in me.vertices:
        for g in v.groups:
            n = names[g.group]
            if n.startswith('DEF-nose'): nose[v.index] += g.weight
            if n.startswith('DEF-lip'): lip[v.index] += g.weight
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
    cnt = 0
    def ss(a, b, x): 
        t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
    import numpy as _np
    wl = vg_weights(body, 'DEF-lip.T.L'); co = _np.array([v.co[:] for v in me.vertices])
    lc = (co * wl[:, None]).sum(0) / wl.sum()
    dy, dz = lc[1] - (-0.152), lc[2] - 1.535
    print('beard landmark shift dy dz', round(float(dy), 4), round(float(dz), 4))
    for v in me.vertices:
        x, y, z = v.co; y -= dy; z -= dz; ax = abs(x); w = 0.0
        if z < 1.455 or z > 1.625 or y > -0.040: continue
        if ax < 0.030 and y > -0.136 and 1.495 < z < 1.56: continue      # inside of the mouth
        # upper edge of the beard: low at the front of the cheek, rising to the ear
        top = 1.528 + ss(-0.125, -0.055, y) * 0.062
        low = 1.468 + ss(-0.14, -0.05, y) * 0.035                        # under the jaw
        if y < -0.045 and low < z < top + 0.006:
            w = ss(top + 0.006, top - 0.006, z) * ss(low, low + 0.012, z) * ss(-0.040, -0.052, y)
        # sides of the mouth, joins moustache to chin
        if 0.026 < ax < 0.045 and 1.510 < z < 1.546 and y < -0.118: w = max(w, 0.9)
        # moustache: between nose base and upper lip
        if moustache and ax < 0.036 and 1.5385 < z < 1.5475 and y < -0.134: w = max(w, 1.0)
        # red of the lips stays clear
        if ax < 0.027 and 1.5205 < z < 1.5390 and y < -0.134: w = 0.0
        if nose[v.index] > 0.35 and z > 1.5465: w = 0.0
        if w > 0.01:
            vg.add([v.index], float(w), 'REPLACE'); cnt += 1
    print(name, 'verts', cnt)
    return vg

def add_hair(body, vg, name, count=2500, length=0.03, children=40, mat=None, seed=1, rough=0.1,
             align=(0, 0, 0), normal=1.0, radius=0.00009, clump=0.0, kink=None, len_rand=0.3, len_group=None):
    bpy.context.view_layer.objects.active = body
    body.modifiers.new(name, 'PARTICLE_SYSTEM')
    ps = body.particle_systems[-1]; st = ps.settings
    st.type = 'HAIR'; st.count = count; st.hair_length = length; st.hair_step = 6
    st.emit_from = 'FACE'; st.use_emit_random = True; st.distribution = 'RAND'; st.use_even_distribution = True
    K = 1 / 4.17
    st.normal_factor = normal * K; st.object_align_factor = tuple(a * K for a in align)
    st.effector_weights.gravity = 0.0
    ps.vertex_group_density = vg.name
    if len_group: ps.vertex_group_length = len_group.name
    ps.seed = seed
    st.child_type = 'INTERPOLATED'; st.rendered_child_count = children; st.child_percent = 2
    st.child_length = 1.0; st.child_length_threshold = 0.0
    st.roughness_1 = rough * 0.3; st.roughness_1_size = 0.02; st.roughness_2 = rough; st.roughness_2_size = 0.01
    st.roughness_endpoint = rough * 0.5; st.roughness_end_shape = 1.0
    st.length_random = len_rand
    st.clump_factor = clump; st.clump_shape = 0.2
    if kink: st.kink = 'CURL'; st.kink_amplitude = kink[0]; st.kink_frequency = kink[1]
    st.radius_scale = 1.0; st.root_radius = radius; st.tip_radius = radius * 0.3
    st.use_hair_bspline = True; st.render_step = 4; st.display_step = 3
    if mat:
        if mat.name not in [s.material.name for s in body.material_slots if s.material]:
            body.data.materials.append(mat)
        st.material = [s.material.name for s in body.material_slots].index(mat.name) + 1
    return ps

def hide_helpers():
    for o in bpy.data.objects:
        if o.name.startswith('WGT-') or 'metarig' in o.name: o.hide_render = True

def tune_skin(body, color=(0.30, 0.125, 0.065), tone=None, rough=None, bump=None, oil=None):
    for s in body.material_slots:
        if not s.material: continue
        for node in s.material.node_tree.nodes:
            if node.name in ('skin_color', 'nails_natural_color') and node.type == 'RGB':
                node.outputs[0].default_value = (*color, 1)
            for k, val in (('skin_tone', tone), ('skin_roughness', rough), ('skin_bump', bump), ('skin_oil', oil)):
                if val is not None and node.name == k: node.outputs[0].default_value = val

def fix_eyes(k=0.55):
    ir = bpy.data.materials.get('charmorph_iris')
    if ir and ir.node_tree.nodes.get('eyes_color'): ir.node_tree.nodes['eyes_color'].outputs[0].default_value = (0.11, 0.045, 0.016, 1)
    m = bpy.data.materials.get('MBlab_human_eyes')
    if not m or m.node_tree.nodes.get('cm_dark'): return
    nt = m.node_tree; tex = nt.nodes['tex_sclera_color']; grp = nt.nodes['Group.001']
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.name = 'cm_dark'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    mx.inputs[2].default_value = (k, k * 0.93, k * 0.88, 1)
    nt.links.new(tex.outputs['Color'], mx.inputs[1]); nt.links.new(mx.outputs[0], grp.inputs['Base Color'])


def atmosphere(density=0.02, aniso=0.6, lo=(-16, -9, -1), hi=(15, 10, 12)):
    """Thin dusty air so sunlight shows as soft shafts."""
    import mathutils
    c = [(a + b) / 2 for a, b in zip(lo, hi)]; sz = [(b - a) for a, b in zip(lo, hi)]
    bpy.ops.mesh.primitive_cube_add(size=1, location=c); ob = bpy.context.object; ob.scale = sz; ob.name = 'Air'
    m = bpy.data.materials.new('Air'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); v = nt.nodes.new('ShaderNodeVolumeScatter')
    v.inputs['Density'].default_value = density; v.inputs['Anisotropy'].default_value = aniso
    nt.links.new(v.outputs[0], out.inputs['Volume']); ob.data.materials.append(m)
    return ob

def post(glare=True, vignette=0.35):
    sc = bpy.context.scene; sc.use_nodes = True; nt = sc.node_tree; nt.nodes.clear()
    rl = nt.nodes.new('CompositorNodeRLayers'); out = nt.nodes.new('CompositorNodeComposite'); last = rl.outputs['Image']
    if glare:
        g = nt.nodes.new('CompositorNodeGlare'); g.glare_type = 'FOG_GLOW'; g.quality = 'HIGH'; g.threshold = 2.5; g.size = 7; g.mix = -0.75
        nt.links.new(last, g.inputs[0]); last = g.outputs[0]
    if vignette:
        el = nt.nodes.new('CompositorNodeEllipseMask'); el.width = 0.95; el.height = 0.95
        bl = nt.nodes.new('CompositorNodeBlur'); bl.filter_type = 'FAST_GAUSS'; bl.use_relative = True; bl.factor_x = 22; bl.factor_y = 22
        nt.links.new(el.outputs[0], bl.inputs[0])
        mr = nt.nodes.new('CompositorNodeMapRange'); mr.inputs[3].default_value = 1 - vignette; mr.inputs[4].default_value = 1.0
        nt.links.new(bl.outputs[0], mr.inputs[0])
        mx = nt.nodes.new('CompositorNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
        nt.links.new(last, mx.inputs[1]); nt.links.new(mr.outputs[0], mx.inputs[2]); last = mx.outputs[0]
    nt.links.new(last, out.inputs[0])


def hair_length_group(body, name='cm_hairlen', lo=0.35):
    """Shorter hair on the sides and back, longer on top (weights used as length factor)."""
    import numpy as np
    me = body.data
    wl = vg_weights(body, 'DEF-lip.T.L'); co = np.array([v.co[:] for v in me.vertices])
    dz = float((co[:, 2] * wl).sum() / wl.sum() - 1.535)
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
    z0, z1 = 1.625 + dz, 1.695 + dz
    for v in me.vertices:
        if v.co.z < 1.5 + dz: continue
        t = min(1.0, max(0.0, (v.co.z - z0) / (z1 - z0))); t = t * t * (3 - 2 * t)
        vg.add([v.index], lo + (1 - lo) * t, 'REPLACE')
    return vg


# ---------------------------------------------------------------- MPFB (MakeHuman) bodies: see body_mpfb.py
def _ss(a, b, x):
    import numpy as np
    t = np.clip((x - a) / (b - a), 0.0, 1.0); return t * t * (3 - 2 * t)

def tune_skin_mpfb(body, color=(0.30, 0.125, 0.065), rough=0.5, k=0.6):
    """MPFB layered skin: base colour from `color` (linear RGB, scaled by k: the MPFB skin shader renders lighter and
    pinker than CharMorph's for the same value), lips darker and redder, darker eyelids, less red subsurface."""
    c = tuple(v * k for v in color)
    lips = (c[0] * 0.78, c[1] * 0.50, c[2] * 0.52)
    lid = (c[0] * 0.70, c[1] * 0.62, c[2] * 0.62)
    dark = (c[0] * 0.55, c[1] * 0.45, c[2] * 0.42)
    nail = (min(1, c[0] * 1.6 + 0.08), min(1, c[1] * 1.6 + 0.06), min(1, c[2] * 1.6 + 0.05))
    n = 0
    for s in body.material_slots:
        if not s.material or not s.material.node_tree: continue
        for nd in s.material.node_tree.nodes:
            if nd.type != 'GROUP' or not nd.node_tree: continue
            g = nd.node_tree.name; I = nd.inputs
            def put(k, v):
                if k in I: I[k].default_value = v if not isinstance(v, tuple) else (*v, 1.0)
            if g == 'MpfbSkinMasterColor':
                put('SkinColor', c); put('LipsColor', lips); put('LipsOverride', 0.0); put('EyelidColor', lid); put('EyelidOverride', 0.0)
                put('AureolaeColor', dark); put('NavelCenterColor', dark); put('GenitalsColor', lid)
                put('FingernailsColor', nail); put('ToenailsColor', nail); put('SpotColor', (c[0] * 0.4, c[1] * 0.3, c[2] * 0.25))
                n += 1
            elif g in ('MpfbBody', 'MpfbFace', 'MpfbEars'):
                put('Roughness', rough); put('VeinStrength', 0.02); put('SSSWeight', 0.05)
            elif g == 'MpfbLips':
                put('LipsRoughness', 0.38)
    print('tune_skin_mpfb: master colour nodes', n)

def fix_eyes_mpfb(iris=(0.075, 0.032, 0.012), iris2=(0.028, 0.012, 0.005), white=(0.54, 0.49, 0.45)):
    """MPFB procedural eyes: brown / dark brown iris, slightly warm whites."""
    for m in bpy.data.materials:
        if not m.node_tree: continue
        for nd in m.node_tree.nodes:
            if nd.type == 'GROUP' and nd.node_tree and nd.node_tree.name == 'EnhancedEye':
                for k, v in (('IrisMajorColor', iris), ('IrisMinorColor', iris2), ('IrisSection4Color', (0.012, 0.006, 0.003)), ('EyeWhiteColor', white)):
                    if k in nd.inputs: nd.inputs[k].default_value = (*v, 1.0)

def _wsum(body, prefixes):
    import numpy as np
    names = [g.name for g in body.vertex_groups]; hit = [n.startswith(prefixes) for n in names]
    w = np.zeros(len(body.data.vertices))
    for v in body.data.vertices:
        for g in v.groups:
            if hit[g.group]: w[v.index] += g.weight
    return w

def head_landmarks(body):
    """Rest-pose landmarks of a Rigify-weighted head (face looks to -Y)."""
    import numpy as np
    co = np.array([v.co[:] for v in body.data.vertices])
    def cen(pref):
        w = _wsum(body, pref); return (co * w[:, None]).sum(0) / max(w.sum(), 1e-9)
    hd = _wsum(body, ('DEF-spine.006',)) > 0.3
    return dict(co=co, brow=cen(('DEF-brow.T.',)), lip=cen(('DEF-lip.T.',)), ear=cen(('DEF-ear.L',)), top=co[hd][:, 2].max(),
                front=co[hd][:, 1].min(), back=co[hd][:, 1].max())

def scalp_group_mpfb(body, rig, name='hair_Caucasian', cid=None, years=30.0, female=False):
    """Scalp density group with a natural hairline: forehead line above the brows, temples, short sideburns in front
    of the ears, above the ears, and down to the nape at the back."""
    import numpy as np
    lm = head_landmarks(body); co = lm['co']; x, y, z = co[:, 0], co[:, 1], co[:, 2]
    head = _wsum(body, ('DEF-spine.006', 'DEF-spine.005', 'DEF-forehead', 'DEF-temple'))
    face = _wsum(body, ('DEF-brow', 'DEF-lid', 'DEF-nose', 'DEF-cheek', 'DEF-lip', 'DEF-chin', 'DEF-jaw'))
    ears = _wsum(body, ('DEF-ear',))
    bz, ey, ez, lz = lm['brow'][2], lm['ear'][1], lm['ear'][2], lm['lip'][2]
    ax = np.abs(x)
    # hairline height as a function of y (front to back) and x (temples recede a little)
    front_line = bz + 0.052 + 0.012 * _ss(0.025, 0.06, ax)              # forehead, higher at the temples
    if cid and not female:
        # every man his own hairline (it was one straight edge, like a cap's): a point in the middle or a round forehead,
        # corners that go back with the years, and the edge a little uneven
        import hashlib
        r = np.random.default_rng(int(hashlib.md5(('hairline:' + cid).encode()).hexdigest()[:12], 16)); u = r.random
        peak, corner = 0.010 * u() ** 1.5, 0.006 + 0.010 * u() + 0.022 * min(1.0, max(0.0, (years - 28) / 35)) * (0.4 + 0.6 * u())
        front_line = bz + 0.054 + 0.008 * u() - peak * np.exp(-(x / 0.014) ** 2) + corner * np.exp(-((ax - 0.046) / 0.016) ** 2) + 0.004 * _ss(0.02, 0.06, ax)
        if years < 16: front_line = bz + 0.043 + 0.005 * u() - 0.4 * peak * np.exp(-(x / 0.014) ** 2)          # a child's is low and round
        front_line += 0.0022 * np.sin(x * 420 + 6 * u()) + 0.0016 * np.sin(x * 910 + 6 * u())
    side_line = ez - 0.005                                              # sideburns reach about mid-ear
    f_ = 0.012 if years < 16 else 0.0
    t = _ss(ey - 0.055 - f_, ey - 0.030 - f_, y)                                  # 0 in front of the temple, 1 at the ear
    line = front_line * (1 - t) + side_line * t
    over_ear = (y > ey - 0.032) & (y < ey + 0.028)
    line = np.where(over_ear, np.maximum(line, ez + 0.040 - 0.040 * _ss(ey + 0.005, ey + 0.028, y)), line)
    back = _ss(ey + 0.010, ey + 0.045, y)
    line = line * (1 - back) + (lz - 0.005) * back                      # nape at the back
    w = _ss(line - 0.002, line + 0.010, z) * _ss(0.2, 0.6, head) * (1 - _ss(0.15, 0.4, face)) * (1 - _ss(0.1, 0.3, ears))
    w *= (1 - _ss(0.08, 0.15, ax + (0.025 if years < 16 else 0.06) * (y < ey - 0.02)))           # nothing on the cheek side of the face
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
    idx = np.nonzero(w > 0.02)[0]
    for i in idx: vg.add([int(i)], float(w[i]), 'REPLACE')
    print(name, 'scalp verts', len(idx))
    return vg

def _group_from(body, name, w):
    import numpy as np
    vg = body.vertex_groups.get(name) or body.vertex_groups.new(name=name)
    for i in np.nonzero(w > 0.02)[0]: vg.add([int(i)], float(w[i]), 'REPLACE')
    return vg

def eyebrows(body, color=None, count=420, thin=1.0, rig=None, female=False, grey=0.0, seed=11):
    """Eyebrows on the brow ridge (from DEF-brow.T.* weights) and upper eyelashes.  With the rig (MPFB bodies) the brows
    are brow_cards (single hairs drawn into a texture on two thin strips: they look like hair in renders and in the
    .glb); without it, or with BROW_CARDS=0, short particle hairs."""
    import numpy as np, bmesh
    co = np.array([v.co[:] for v in body.data.vertices]); x, z = co[:, 0], co[:, 2]
    m = hair_mat('Brows', melanin=0.95, red=0.25, rough=0.4, color=color)
    out = []
    cards = rig is not None and os.environ.get('BROW_CARDS', '1') == '1'
    if cards: out.append(brow_cards(body, rig, color=color, female=female, grey=grey, seed=seed))
    for s, sx in (() if cards else (('L', 1), ('R', -1))):
        wb = _wsum(body, (f'DEF-brow.T.{s}',))
        sel = wb > 0.25
        if not sel.any(): continue
        # brow arc: a band around the weighted height at each x, thinner towards the tail
        xs = np.abs(x)
        P = co[sel]; c = np.polyfit(np.abs(P[:, 0]), P[:, 2], 2, w=wb[sel])
        zc = np.polyval(c, xs) + 0.002
        half = (0.0055 - 0.0025 * _ss(0.03, 0.068, xs)) * thin
        w = _ss(0.15, 0.4, wb) * (1 - _ss(half * 0.6, half, np.abs(z - zc))) * _ss(0.012, 0.018, xs) * (1 - _ss(0.064, 0.072, xs))
        w *= (sx * x > 0)
        vg = _group_from(body, 'cm_brow_' + s, w)
        out.append(add_hair(body, vg, 'brow_' + s, count=int(count * thin), length=1.0, normal=0.0018, align=(0.0055 * sx, -0.001, 0.0016), children=6,
                            mat=m, seed=11 if s == 'L' else 12, rough=0.0015, radius=0.00006, len_rand=0.4))
    # upper lashes: the MakeHuman lid folds into the socket (no open edge), so take, per 1.5 mm slice across each upper lid,
    # the lowest vertex of the lid's front surface: that is the lid margin
    lid = _wsum(body, ('DEF-lid.T.',))
    cand = np.nonzero(lid > 0.4)[0]
    lw = np.zeros(len(co))
    if len(cand):
        bins = np.floor(co[cand, 0] / 0.0015).astype(int)
        for bi in np.unique(bins):
            cc = cand[bins == bi]; fr_ = cc[co[cc, 1] < co[cc, 1].min() + 0.0025]   # front surface of the lid
            lw[fr_[np.argmin(co[fr_, 2])]] = 1.0                                       # its lowest point = margin
    if lw.sum() > 6:
        me = body.data; nb = lw.copy()
        for e in me.edges:
            a_, b_ = e.vertices
            if lw[a_] > 0.5 or lw[b_] > 0.5:
                nb[a_] = max(nb[a_], 0.5); nb[b_] = max(nb[b_], 0.5)
        vg = _group_from(body, 'cm_lashes', nb)
        lm = hair_mat('Lashes', rough=0.4, color=(0.008, 0.006, 0.005))
        out.append(add_hair(body, vg, 'lashes', count=320, length=1.0, normal=0.0003, align=(0, -0.0045, 0.0018), children=4,
                            mat=lm, seed=13, rough=0.0004, radius=0.00006, len_rand=0.3))
        print('lashes: margin verts', int(lw.sum()))
    return out

def long_hair_bun(body, rig, color=None, n=40000, seg=10, bun_n=9000, seed=5, name='hair_bun'):
    """Long hair combed back over the head and gathered into a coiled bun low at the back: a Curves hair object
    (explicit strands, rendered by Cycles like particle hair), parented to the head bone.  Uses the scalp group."""
    import numpy as np, mathutils
    from mathutils.bvhtree import BVHTree
    rng = np.random.default_rng(seed)
    lm = head_landmarks(body); co = lm['co']; me = body.data
    w = vg_weights(body, 'hair_Caucasian')
    me.calc_loop_triangles()
    tris = np.array([t.vertices[:] for t in me.loop_triangles]); A = co[tris]
    cr = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); area = 0.5 * np.linalg.norm(cr, axis=1)
    fn = cr / np.maximum(np.linalg.norm(cr, axis=1), 1e-12)[:, None]
    pr = area * w[tris].mean(1); pr /= pr.sum()
    ti = rng.choice(len(tris), n, p=pr); u = rng.random((n, 2)); m = u.sum(1) > 1; u[m] = 1 - u[m]
    R = A[ti, 0] + (A[ti, 1] - A[ti, 0]) * u[:, :1] + (A[ti, 2] - A[ti, 0]) * u[:, 1:]; N = fn[ti]
    hd = _wsum(body, ('DEF-spine.006',)) > 0.3; H = co[hd]
    c = (H.min(0) + H.max(0)) / 2; c[2] = lm['ear'][2] + 0.01
    B = np.array([0.0, lm['back'] + 0.010, lm['ear'][2] + 0.030]); rb = 0.030
    bvh = BVHTree.FromPolygons([tuple(v) for v in co], [p.vertices[:] for p in me.polygons])
    # strand ends on the bun's rim, on the side the strand comes from
    phi = np.arctan2(R[:, 2] - B[2], R[:, 0] - B[0]) + rng.normal(0, 0.12, n)
    T = B + np.c_[np.cos(phi) * rb, np.full(n, -0.006), np.sin(phi) * rb] * rng.uniform(0.75, 1.0, n)[:, None]
    ts = np.linspace(0, 1, seg)
    sx = np.where(R[:, 0] >= 0, 1.0, -1.0)
    part = 0.022 * _ss(lm['ear'][1] - 0.01, lm['front'] + 0.03, R[:, 1]) * _ss(lm['ear'][2] + 0.03, lm['top'] - 0.03, R[:, 2])
    ear_top = lm['ear'][2] + 0.035
    lift = np.clip(ear_top + 0.012 - R[:, 2], 0, None) * 1.0 * (R[:, 1] < lm['ear'][1] + 0.01) * (np.abs(R[:, 0]) > 0.04)
    P = np.zeros((n, seg, 3))
    for i in range(n):
        a = R[i] - c; b = T[i] - c; ra, rb_ = np.linalg.norm(a), np.linalg.norm(b); a /= ra; b /= rb_
        om = math.acos(max(-1.0, min(1.0, float(a @ b))))
        for k, t in enumerate(ts):
            if k == 0: P[i, 0] = R[i]; continue
            if om < 1e-4: d = a
            else: d = (math.sin((1 - t) * om) * a + math.sin(t * om) * b) / math.sin(om)
            q = c + d * (ra * (1 - t) + rb_ * t)
            q[0] += sx[i] * part[i] * math.sin(math.pi * min(1.0, t * 1.6))      # combed out to the side from a centre parting
            q[2] += lift[i] * math.sin(math.pi * t)                                 # temples: over the ear, not through it
            off = 0.0015 + 0.0055 * t if k > 1 else 0.0018
            loc, nor, _, _ = bvh.find_nearest(mathutils.Vector(q))
            if loc is not None:
                lv = np.array(loc[:]); nv = np.array(nor[:])
                if (q - lv) @ nv < off: q = lv + nv * off
            P[i, k] = q
    # a little waviness / clumping so it does not look combed with a ruler
    P[:, 1:] += rng.normal(0, 0.0008, (n, seg - 1, 3)) * ts[None, 1:, None]
    # the bun: a coiled rope of hair (torus) low at the back, strands twisting round the rope, plus a few across its middle
    bs = 16; Q = np.zeros((bun_n, bs, 3))
    Rm, rm = 0.020, 0.0145
    ax_ = np.array([0.0, 1.0, 0.0]); e1 = np.array([1.0, 0, 0]); e2 = np.array([0, 0, 1.0])
    u0 = rng.uniform(0, 2 * np.pi, bun_n); us = rng.uniform(0.5, 1.1, bun_n) * np.pi
    v0 = rng.uniform(0, 2 * np.pi, bun_n); tw = rng.uniform(1.6, 2.4, bun_n); rr = rm * rng.uniform(0.80, 1.08, bun_n)
    core = rng.random(bun_n) < 0.12
    Bc = B + ax_ * 0.010
    for k in range(bs):
        f = k / (bs - 1); u = u0 + us * f; v = v0 + tw * us * f
        rad = Rm + rr * np.cos(v)
        P_ = Bc + (rad * np.cos(u))[:, None] * e1 + (rad * np.sin(u))[:, None] * e2 + (rr * np.sin(v))[:, None] * ax_
        # strands crossing the centre of the coil
        cu = u0 + np.pi * f; cr_ = Rm * 0.9 * (2 * f - 1)
        C_ = Bc + ax_ * (rm * 0.75) + (cr_ * np.cos(u0))[:, None] * e1 + (cr_ * np.sin(u0))[:, None] * e2 + (0.003 * np.sin(np.pi * f) * np.ones(bun_n))[:, None] * ax_
        Q[:, k] = np.where(core[:, None], C_, P_)
    crv = bpy.data.hair_curves.new(name)
    sizes = [seg] * n + [bs] * bun_n
    crv.add_curves(sizes)
    pos = np.concatenate([P.reshape(-1, 3), Q.reshape(-1, 3)]).astype(np.float32)
    crv.position_data.foreach_set('vector', pos.reshape(-1))
    rad = np.concatenate([np.tile(np.linspace(0.00011, 0.00004, seg), n), np.full(bun_n * bs, 0.0001)]).astype(np.float32)
    ra_ = crv.attributes.get('radius') or crv.attributes.new('radius', 'FLOAT', 'POINT')
    ra_.data.foreach_set('value', rad)
    ob = bpy.data.objects.new(name, crv); bpy.context.scene.collection.objects.link(ob)
    crv.materials.append(hair_mat('HairLong', melanin=0.93, red=0.25, rough=0.32, color=color))
    ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'DEF-spine.006'
    bpy.context.view_layer.update(); ob.matrix_world = body.matrix_world.copy()
    hair_cap(body, rig, w, color)
    print(name, 'strands', n, '+ bun', bun_n)
    return ob

def hair_cap(body, rig, w, color=None, offset=0.0008, name='hair_cap'):
    """Thin dark shell over the scalp under the hair, so skin does not shine through combed-flat hair (and the
    exported .glb, which has no hair strands, gets a hair colour on the head)."""
    import bmesh, numpy as np
    co, _, _ = _posed_mesh(body)                                # the posed head (the body may stand in a natural pose)
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    for v in bm.verts: v.co = co[v.index]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if w[v.index] < 0.5], context='VERTS')
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new('HairCap'); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    c = color or (0.018, 0.012, 0.009)
    pr.inputs['Base Color'].default_value = (c[0] * 0.5, c[1] * 0.5, c[2] * 0.5, 1); pr.inputs['Roughness'].default_value = 0.9
    try: pr.inputs['Specular IOR Level'].default_value = 0.2
    except Exception: pass
    me.materials.append(m)
    ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'DEF-spine.006'
    bpy.context.view_layer.update(); ob.matrix_world = mathutils.Matrix.Identity(4)
    return ob


# ---------------------------------------------------------------- long hair, braids, matted locks and beards as Curves hair
# Every generator below works on the POSED body (so it fits whatever standing pose the body has), places explicit strands
# (a Blender hair Curves object, rendered by Cycles like particle hair) and parents them to the head bone.
# All randomness comes from a seed, so the same character always gets the same hair.

def _posed_mesh(body):
    """Posed (evaluated) vertex positions in world space, the triangles, and a BVH of the posed body."""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get(); ev = body.evaluated_get(dg); me = ev.to_mesh()
    co = np.array([(body.matrix_world @ v.co)[:] for v in me.vertices])
    polys = [p.vertices[:] for p in me.polygons]
    ev.to_mesh_clear()
    if len(co) != len(body.data.vertices): co = np.array([(body.matrix_world @ v.co)[:] for v in body.data.vertices])
    bvh = BVHTree.FromPolygons([tuple(v) for v in co], polys)
    body.data.calc_loop_triangles()
    tris = np.array([t.vertices[:] for t in body.data.loop_triangles])
    return co, tris, bvh

def _head_frame(body, co):
    """Landmarks of the posed head: centre, ear, brow, lip, top, front and back (face looks to -Y)."""
    import numpy as np
    def cen(pref):
        w = _wsum(body, pref); return (co * w[:, None]).sum(0) / max(w.sum(), 1e-9)
    hd = _wsum(body, ('DEF-spine.006',)) > 0.3; H = co[hd]
    ear_l, ear_r = cen(('DEF-ear.L',)), cen(('DEF-ear.R',))
    ear = (ear_l + ear_r) / 2; ear[0] = abs(ear_l[0] - ear_r[0]) / 2
    c = (H.min(0) + H.max(0)) / 2; c[2] = ear[2] + 0.01
    return dict(c=c, ear=ear, ear_l=ear_l, brow=cen(('DEF-brow.T.',)), lip=cen(('DEF-lip.T.',)), top=H[:, 2].max(),
                front=H[:, 1].min(), back=H[:, 1].max(), half_w=(H[:, 0].max() - H[:, 0].min()) / 2, H=H)

def _sample_group(co, tris, w, n, rng):
    """n random points (and face normals) on the surface, with density from per-vertex weights w."""
    import numpy as np
    A = co[tris]; cr = np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]); area = 0.5 * np.linalg.norm(cr, axis=1)
    fn = cr / np.maximum(np.linalg.norm(cr, axis=1), 1e-12)[:, None]
    pr = area * w[tris].mean(1); pr /= pr.sum()
    ti = rng.choice(len(tris), n, p=pr); u = rng.random((n, 2)); m = u.sum(1) > 1; u[m] = 1 - u[m]
    P = A[ti, 0] + (A[ti, 1] - A[ti, 0]) * u[:, :1] + (A[ti, 2] - A[ti, 0]) * u[:, 1:]
    return P, fn[ti], ti

def _push_out(bvh, P, off):
    """Move every point that is closer than `off` (scalar or per point) to the body surface out along the surface normal."""
    import numpy as np
    shp = P.shape; Q = P.reshape(-1, 3).copy(); offs = np.broadcast_to(np.asarray(off, float), shp[:-1]).reshape(-1)
    V_ = mathutils.Vector
    for i in range(len(Q)):
        loc, nor, _, dist = bvh.find_nearest(V_(Q[i]), 0.08)
        if loc is None: continue
        lv = np.array(loc[:]); nv = np.array(nor[:]); s = (Q[i] - lv) @ nv
        if s < offs[i]: Q[i] = Q[i] + nv * (offs[i] - s)
    return Q.reshape(shp)

def hair_mat_grey(name, melanin=0.93, red=0.28, rough=0.32, grey=0.0, ash=0.0, color=None):
    """Hair shader for Curves hair.  Each strand carries a 0..1 attribute 'grey': a grey strand is a white (unpigmented)
    hair, so a head with grey=0.4 has 40 % white hairs among dark ones: real salt-and-pepper greying.
    `ash` dulls everything a little (dust and ash on an ascetic's matted hair)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); h = nt.nodes.new('ShaderNodeBsdfHairPrincipled')
    h.parametrization = 'COLOR' if color else 'MELANIN'
    h.inputs['Roughness'].default_value = rough; h.inputs['Radial Roughness'].default_value = 0.45 + 0.3 * ash
    for k_, v_ in (('Random Color', 0.18), ('Random Roughness', 0.25)):
        if k_ in h.inputs: h.inputs[k_].default_value = v_
    if color:
        h.parametrization = 'COLOR'; h.inputs['Color'].default_value = (*color, 1)
    else:
        h.parametrization = 'MELANIN'; h.inputs['Melanin Redness'].default_value = red
        at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_type = 'GEOMETRY'; at.attribute_name = 'grey'
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[3].default_value = melanin; mr.inputs[4].default_value = 0.0 + 0.06 * ash
        nt.links.new(at.outputs['Fac'], mr.inputs[0]); nt.links.new(mr.outputs[0], h.inputs['Melanin'])
        mr2 = nt.nodes.new('ShaderNodeMapRange'); mr2.inputs[3].default_value = red; mr2.inputs[4].default_value = 0.0 + 0.10 * ash   # white hair is not yellow
        nt.links.new(at.outputs['Fac'], mr2.inputs[0]); nt.links.new(mr2.outputs[0], h.inputs['Melanin Redness'])
    nt.links.new(h.outputs[0], out.inputs[0])
    return m

def _curves_object(name, strands, mat, rig, body, r_root=0.00011, r_tip=0.00004, grey=None, rng=None):
    """Hair Curves object from a list of (k_i, 3) point arrays (world space), parented to the head bone."""
    import numpy as np
    strands = [s for s in strands if len(s) >= 2]
    crv = bpy.data.hair_curves.new(name); crv.add_curves([len(s) for s in strands])
    pos = np.concatenate(strands).astype(np.float32); crv.position_data.foreach_set('vector', pos.reshape(-1))
    rad = np.concatenate([np.linspace(r_root, r_tip, len(s)) ** 1.0 for s in strands]).astype(np.float32)
    ra_ = crv.attributes.get('radius') or crv.attributes.new('radius', 'FLOAT', 'POINT'); ra_.data.foreach_set('value', rad)
    if grey is not None:
        rng = rng or np.random.default_rng(0)
        g = (rng.random(len(strands)) < grey).astype(np.float32)           # a hair is pigmented or white, nothing between
        ga = crv.attributes.new('grey', 'FLOAT', 'CURVE'); ga.data.foreach_set('value', g)
    ob = bpy.data.objects.new(name, crv); bpy.context.scene.collection.objects.link(ob); crv.materials.append(mat)
    ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'DEF-spine.006'
    bpy.context.view_layer.update(); ob.matrix_world = mathutils.Matrix.Identity(4)
    print(name, 'strands', len(strands), 'points', len(pos))
    return ob

def _resample(P, n):
    """Resample a polyline to n points evenly spaced along its length."""
    import numpy as np
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    s = np.linspace(0, d[-1], n)
    return np.c_[[np.interp(s, d, P[:, j]) for j in range(3)]].T, d[-1]

def _smooth_line(P, it=3, keep_ends=True):
    import numpy as np
    for _ in range(it):
        Q = P.copy(); Q[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4
        if not keep_ends: Q[-1] = (P[-2] + P[-1]) / 2
        P = Q
    return P

def _scalp_paths(body, rig, co, tris, bvh, hf, targets_fn, n, seg, rng, vol=0.010, part=True, w=None):
    """Strands from the scalp combed over the head to target points (targets_fn(R) -> T), staying outside the head
    with some volume.  Returns roots R (n,3), paths P (n,seg,3)."""
    import numpy as np
    w = vg_weights(body, 'hair_Caucasian') if w is None else w
    R, N, _ = _sample_group(co, tris, w, n, rng)
    T = targets_fn(R)
    c = hf['c']; ear = hf['ear']
    ts = np.linspace(0, 1, seg)
    a = R - c; b = T - c; ra = np.linalg.norm(a, axis=1); rb = np.linalg.norm(b, axis=1); a /= ra[:, None]; b /= rb[:, None]
    om = np.arccos(np.clip((a * b).sum(1), -1, 1)); so = np.maximum(np.sin(om), 1e-6)
    sx = np.where(R[:, 0] >= c[0], 1.0, -1.0)
    pt = (0.020 * _ss(ear[1] - 0.01, hf['front'] + 0.03, R[:, 1]) * _ss(ear[2] + 0.03, hf['top'] - 0.03, R[:, 2])) if part else np.zeros(n)
    ear_top = ear[2] + 0.035
    lift = np.clip(ear_top + 0.014 - R[:, 2], 0, None) * 1.1 * (R[:, 1] < ear[1] + 0.012) * (np.abs(R[:, 0] - c[0]) > 0.04)
    layer = rng.uniform(0.35, 1.0, n)                                  # strands at several depths: the hair has body
    P = np.zeros((n, seg, 3))
    for k, t in enumerate(ts):
        d = (np.sin((1 - t) * om)[:, None] * a + np.sin(t * om)[:, None] * b) / so[:, None]
        d = np.where((om < 1e-4)[:, None], a, d)
        q = c + d * (ra * (1 - t) + rb * t)[:, None]
        q[:, 0] += sx * pt * np.sin(np.pi * min(1.0, t * 1.6))
        q[:, 2] += lift * np.sin(np.pi * t)
        P[:, k] = q
    off = 0.0015 + (0.0020 + vol * layer[:, None]) * np.sin(np.pi * np.clip(ts[None, :] * 1.15, 0, 1)) ** 0.7
    off[:, 0] = 0.0012
    P = _push_out(bvh, P, off)
    P[:, 0] = R
    return R, P

def _jasmine(points, dirs, name, rng, size=0.0075, col=(0.80, 0.78, 0.66), outs=None):
    """A garland of jasmine (a gajra): open five-petalled blossoms and round buds between them, close together on a string,
    turned outwards (outs) from the hair.  (Buds of two millimetres looked like a tangled wire from two steps away.)"""
    import numpy as np, bmesh
    bm = bmesh.new(); unit = lambda v: v / max(np.linalg.norm(v), 1e-9)
    for i, (p, d) in enumerate(zip(points, dirs)):
        p = np.asarray(p, float); d = unit(np.asarray(d, float)); s = size * rng.uniform(0.85, 1.15)
        o = unit(np.asarray(outs[i], float) + rng.normal(0, 0.25, 3)) if outs is not None else d
        if i % 3 == 2:                                                        # a bud
            g = bmesh.ops.create_uvsphere(bm, u_segments=6, v_segments=4, radius=1.0)
            q = mathutils.Vector((0, 0, 1)).rotation_difference(mathutils.Vector(o))
            M = mathutils.Matrix.Translation(mathutils.Vector(p)) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((s * 0.55, s * 0.55, s * 0.9, 1))
            bmesh.ops.transform(bm, matrix=M, verts=g['verts']); continue
        a = unit(np.cross(o, d if abs(o @ d) < 0.9 else np.array([0.3, 0.5, 0.8]))); b = np.cross(o, a); t0 = rng.uniform(0, 6.28); c = p + o * s * 0.25
        at = lambda r, t, h: bm.verts.new(tuple(c + (a * np.cos(t) + b * np.sin(t)) * r * s + o * h * s))
        mid = at(0, 0, 0)
        for k in range(5):                                                    # petals: narrow at the middle, wide, a round tip, a little cupped
            t = t0 + 2 * np.pi * k / 5
            v = [at(0.75, t - 0.50, 0.22), at(1.25, t - 0.20, 0.42), at(1.25, t + 0.20, 0.42), at(0.75, t + 0.50, 0.22)]
            bm.faces.new((mid, v[0], v[1], v[2], v[3]))
            w = [bm.verts.new(tuple(np.array(x.co) - o * 0.0012)) for x in [mid] + v]; bm.faces.new(tuple(reversed(w)))      # (its back: the game draws one side)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for pl in me.polygons: pl.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new('Jasmine'); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (*col, 1); pr.inputs['Roughness'].default_value = 0.55
    try:
        pr.inputs['Subsurface Weight'].default_value = 0.3; pr.inputs['Subsurface Radius'].default_value = (0.004, 0.004, 0.003)
    except Exception: pass
    me.materials.append(m)
    return ob

def _tie(center_pts, radius, name, col=(0.30, 0.03, 0.02)):
    """A thin cord tie (closed loop through center_pts)."""
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = 2
    sp = cu.splines.new('POLY'); sp.points.add(len(center_pts) - 1); sp.use_cyclic_u = True
    for i, p in enumerate(center_pts): sp.points[i].co = (*p, 1)
    ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.new(name + '_m'); m.use_nodes = True; pr = m.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (*col, 1); pr.inputs['Roughness'].default_value = 0.7
    cu.materials.append(m)
    return ob

def _parent_head(obs, rig):
    for ob in obs:
        if ob is None: continue
        mw = ob.matrix_world.copy(); ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'DEF-spine.006'
        bpy.context.view_layer.update(); ob.matrix_world = mw

def _surface_line(bvh, x, y_from, zs, sign):
    """For each z: the y where a ray along -sign*Y (from y_from) meets the body at (x, z); NaN where it misses."""
    import numpy as np
    out = np.full(len(zs), np.nan)
    for i, z in enumerate(zs):
        h = bvh.ray_cast(mathutils.Vector((x, y_from, z)), mathutils.Vector((0, -sign, 0)), 1.5)
        if h[0] is not None: out[i] = h[0].y
    return out

def _braid_strands(C, e_lat, e_dep, width, rng, per=2200, pitch=0.058, tassel=0.07, step=0.005):
    """Three-strand plait along the centre line C (m,3) with per-point lateral / depth directions and widths.
    Each of the three locks is a bundle of `per` hairs following the plait curve (the classic over-under figure);
    over the last `tassel` metres the locks open into a loose tassel."""
    import numpy as np
    m = len(C); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; Lb = s[-1]
    strands = []
    tas = _ss(Lb - tassel, Lb - tassel * 0.3, s)
    for i in range(3):
        th = 2 * np.pi * s / pitch + 2 * np.pi * i / 3
        lat = (width * 0.36) * np.sin(th) * (1 - tas)
        dep = (width * 0.15) * np.sin(2 * th) * (1 - tas)
        Si = C + e_lat * lat[:, None] + e_dep * dep[:, None]
        rs = width * 0.36 * (1 + 0.9 * tas)
        rho = np.sqrt(rng.random(per)); psi = rng.uniform(0, 2 * np.pi, per)
        tw = rng.normal(0, 0.6, per)                                     # hairs wander a little inside the lock
        endl = Lb - rng.uniform(0, 0.03, per) * (rng.random(per) < 0.6)  # uneven ends in the tassel
        for j in range(per):
            ang = psi[j] + tw[j] * s / max(Lb, 1e-6) * 3 + th * 0.15
            off = (e_lat * np.cos(ang)[:, None] + e_dep * np.sin(ang)[:, None]) * (rho[j] * rs)[:, None]
            P = Si + off + np.outer(np.sin(s * rng.uniform(20, 60) + rng.uniform(0, 6.3)), rng.normal(0, 0.0007, 3))   # loose hairs
            keep = s <= endl[j]
            P = P[keep]
            if len(P) > 2: strands.append(P)
    return strands

def long_hair(body, rig, kind='bun', color=None, grey=0.0, flowers=False, seed=5, length=None, curl=0.0, n=36000,
              name='hair_long', wild=False):
    """Long hair for women (and long wild hair for men), from the posed body:
       kind 'bun'        combed back from a centre parting into a large coiled bun low at the back of the head
            'braid'      gathered at the nape into one long three-strand braid hanging down the back
            'braid_front' gathered behind the right ear into a long braid brought forward over the right shoulder
            'loose'      unbound hair falling down the back (Draupadi after the dice hall), a few locks in front
       grey: fraction of white hairs; flowers: a string of jasmine round the bun / at the top of the braid;
       curl: 0..1 waviness; wild: uncombed, frizzy, no parting (forest people, rakshasas)."""
    import numpy as np
    rng = np.random.default_rng(seed)
    co, tris, bvh = _posed_mesh(body); hf = _head_frame(body, co); c = hf['c']; ear = hf['ear']
    w = vg_weights(body, 'hair_Caucasian')
    mat = hair_mat_grey('HairLong', melanin=0.90, red=0.33 if not wild else 0.45, rough=0.28 if not wild else 0.42, color=color if grey <= 0 else None)
    _, nkh, nkt = (lambda M: (M[0], np.array(M[1][:]), np.array(M[2][:])))(_bone(rig, 'DEF-spine.004'))
    _, s1h, _ = (lambda M: (M[0], np.array(M[1][:]), np.array(M[2][:])))(_bone(rig, 'DEF-spine.001'))
    obs = []; strands = []; n_scalp = braid = None
    if kind == 'bun':
        B = np.array([c[0], hf['back'] + 0.004, ear[2] - 0.028])
        B = _push_out(bvh, B[None, None], 0.034)[0, 0]
        ax_ = B - np.array([c[0], c[1], ear[2] + 0.02]); ax_[2] *= 0.6; ax_ /= np.linalg.norm(ax_)   # bun faces back and a little down
        e1 = np.cross(ax_, [0, 0, 1.0]); e1 /= np.linalg.norm(e1); e2 = np.cross(e1, ax_)
        Rm, rm = 0.031, 0.021
        def tgt(R):
            u = R - B; phi = np.arctan2(u @ e2, u @ e1) + rng.normal(0, 0.15, len(R))
            rr = (Rm + rm * 0.4) * rng.uniform(0.7, 1.0, len(R))
            return B - ax_ * 0.012 + np.cos(phi)[:, None] * e1 * rr[:, None] + np.sin(phi)[:, None] * e2 * rr[:, None]
        R, P = _scalp_paths(body, rig, co, tris, bvh, hf, tgt, n, 11, rng, vol=0.011, w=w)
        strands += list(P + rng.normal(0, 0.0006, P.shape) * np.linspace(0, 1, P.shape[1])[None, :, None])
        # the bun: a thick rope of hair coiled into a ring, strands winding round the rope
        bun_n, bs = 12000, 18
        u0 = rng.uniform(0, 2 * np.pi, bun_n); us = rng.uniform(0.5, 1.2, bun_n) * np.pi
        v0 = rng.uniform(0, 2 * np.pi, bun_n); tw = rng.uniform(1.6, 2.6, bun_n); rr = rm * np.sqrt(rng.uniform(0.25, 1.0, bun_n)) * rng.uniform(0.95, 1.1, bun_n)
        Q = np.zeros((bun_n, bs, 3))
        for k in range(bs):
            f = k / (bs - 1); u = u0 + us * f; v = v0 + tw * us * f
            rad = Rm + rr * np.cos(v)
            Q[:, k] = B + (rad * np.cos(u))[:, None] * e1 + (rad * np.sin(u))[:, None] * e2 + (rr * np.sin(v) * 0.85)[:, None] * ax_
        # centre of the coil, filled
        cn = 2500; Cq = np.zeros((cn, 10, 3)); u0 = rng.uniform(0, 2 * np.pi, cn); rr0 = Rm * np.sqrt(rng.random(cn)) * 0.9
        for k in range(10):
            f = k / 9; u = u0 + 1.5 * np.pi * f; rad = rr0 * (1 - 0.3 * f)
            Cq[:, k] = B + ax_ * (0.004 + 0.006 * np.sin(np.pi * f)) + (rad * np.cos(u))[:, None] * e1 + (rad * np.sin(u))[:, None] * e2
        strands += list(Q) + list(Cq)
        if flowers:
            K = 46; ang = np.linspace(0, 2 * np.pi, K, endpoint=False)
            rf = Rm + rm * 0.95
            pts = [B - ax_ * 0.004 + (np.cos(a) * e1 + np.sin(a) * e2) * rf + rng.normal(0, 0.0015, 3) for a in ang]
            dirs = [-(np.sin(a) * e1) + np.cos(a) * e2 + rng.normal(0, 0.4, 3) for a in ang]
            pts2 = [B - ax_ * 0.0 + (np.cos(a) * e1 + np.sin(a) * e2) * (rf + 0.006) + ax_ * 0.006 + rng.normal(0, 0.0015, 3) for a in ang + np.pi / K]
            outs = [np.cos(a) * e1 + np.sin(a) * e2 for a in ang]
            obs.append(_jasmine(pts + pts2, dirs + dirs, 'gajra', rng, outs=outs + [o_ + ax_ * 0.8 for o_ in outs]))
    elif kind in ('braid', 'braid_front'):
        front = kind == 'braid_front'
        if front:
            G = np.array([c[0] - hf['half_w'] * 0.55, hf['back'] - 0.020, ear[2] - 0.040])
        else:
            G = np.array([c[0], hf['back'] - 0.006, ear[2] - 0.030])
        G = _push_out(bvh, G[None, None], 0.016)[0, 0]
        def tgt(R):
            d = rng.normal(0, 1, (len(R), 3)); d /= np.linalg.norm(d, axis=1)[:, None]
            return G + d * 0.010 * rng.random(len(R))[:, None] ** 0.5
        R, P = _scalp_paths(body, rig, co, tris, bvh, hf, tgt, n, 11, rng, vol=0.009, w=w)
        strands += list(P + rng.normal(0, 0.0005, P.shape) * np.linspace(0, 1, P.shape[1])[None, :, None])
        Lb = length or 0.55
        rb = 0.014
        if not front:
            zs = G[2] - np.linspace(0, Lb, 80)
            yb = _surface_line(bvh, G[0], 1.0, zs, +1)
            yc = np.full(len(zs), G[1]); prev = G[1]
            for i in range(len(zs)):
                v = yb[i] + rb + 0.006 if not np.isnan(yb[i]) else -1
                prev = max(prev, v); yc[i] = prev
            sway = rng.uniform(-0.03, 0.03)
            C = np.c_[G[0] + sway * np.linspace(0, 1, len(zs)) ** 2, yc, zs]
        else:
            x1 = c[0] - 0.082
            h = bvh.ray_cast(mathutils.Vector((x1, nkh[1] + 0.01, nkh[2] + 0.25)), mathutils.Vector((0, 0, -1)), 0.6)
            zt = h[0].z if h[0] is not None else nkh[2] - 0.02
            P1 = np.array([x1, nkh[1] + 0.012, zt + rb + 0.010])
            x2 = c[0] - 0.072
            zs = np.linspace(zt - 0.04, zt - 0.04 - Lb, 70)
            yf = _surface_line(bvh, x2, -1.0, zs, -1)
            yc = np.zeros(len(zs)); prev = None
            for i in range(len(zs)):
                v = yf[i] - rb - 0.018 if not np.isnan(yf[i]) else (prev if prev is not None else nkh[1] - 0.12)
                prev = v if prev is None else min(prev, v); yc[i] = prev
            C = np.r_[G[None], (G + P1)[None] / 2 + np.array([[0, 0.01, 0.01]]), P1[None], np.c_[np.full(len(zs), x2), yc, zs]]
        C = _smooth_line(C, 6)
        C, Lc = _resample(C, max(60, int(Lb / 0.004)))
        cut = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))] <= Lb
        C = C[cut]
        for _ in range(3):
            C = _push_out(bvh, C[None], rb + 0.012)[0]; C = _smooth_line(C, 2)
        # frame: depth = away from the body, lateral = across
        Tn = np.gradient(C, axis=0); Tn /= np.linalg.norm(Tn, axis=1)[:, None]
        Dp = np.zeros_like(C)
        for i, p in enumerate(C):
            loc, nor, _, _ = bvh.find_nearest(mathutils.Vector(p))
            Dp[i] = (p - np.array(loc[:])) if loc is not None else np.array([0, 1.0, 0])
        Dp -= Tn * (Dp * Tn).sum(1)[:, None]; Dp /= np.maximum(np.linalg.norm(Dp, axis=1), 1e-9)[:, None]
        for _ in range(6): Dp[1:-1] = (Dp[:-2] + 2 * Dp[1:-1] + Dp[2:]) / 4; Dp /= np.linalg.norm(Dp, axis=1)[:, None]
        Lt = np.cross(Tn, Dp)
        s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; Lr = s[-1]
        width = 0.034 - 0.012 * (s / Lr) + 0.006 * (1 - _ss(0.0, 0.05, s))
        n_scalp = len(strands)
        braid = dict(C=C.ravel().tolist(), Lt=Lt.ravel().tolist(), Dp=Dp.ravel().tolist(), width=width.tolist(), pitch=0.058, tassel=0.07)
        strands += _braid_strands(C, Lt, Dp, width, rng, per=1500)
        # cord ties: one at the top of the braid, one above the tassel
        for sv, rr_ in ((0.02, 0.0105), (Lr - 0.075, 0.0085)):
            i = int(np.searchsorted(s, sv)); i = min(i, len(C) - 1)
            ring = [C[i] + (Lt[i] * math.cos(a) + Dp[i] * math.sin(a)) * rr_ for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
            obs.append(_tie(ring, 0.0016, 'braid_tie', col=(0.40, 0.05, 0.02) if not flowers else (0.55, 0.36, 0.06)))
        if flowers:                                   # jasmine wound round the top of the braid and round the gathered hair
            pts, dirs, outs = [], [], []
            for j in range(64):
                f = j / 63; sv = 0.03 + f * 0.10; i = min(int(np.searchsorted(s, sv)), len(C) - 1)
                a = f * 2 * np.pi * 3.2
                pts.append(C[i] + (Lt[i] * math.cos(a) + Dp[i] * math.sin(a)) * (width[i] * 0.55 + 0.003))
                outs.append(Lt[i] * math.cos(a) + Dp[i] * math.sin(a))
                dirs.append(Tn[i] + rng.normal(0, 0.3, 3))
            obs.append(_jasmine(pts, dirs, 'gajra', rng, outs=outs))
    elif kind == 'loose':
        Lh = length or 0.50
        def tgt(R):
            u = R - c; phi = np.arctan2(u[:, 0], u[:, 1])                       # 0 = straight back
            pe = phi * (0.42 if not wild else 0.55)
            ze = ear[2] - 0.035 - 0.02 * np.cos(pe)
            d = np.c_[np.sin(pe), np.cos(pe), np.zeros(len(R))]
            return c * np.array([1, 1, 0]) + d * (hf['half_w'] * 0.95) + np.c_[np.zeros(len(R)), np.zeros(len(R)), ze]
        R, P = _scalp_paths(body, rig, co, tris, bvh, hf, tgt, n, 10, rng, vol=0.012 if not wild else 0.026, part=not wild, w=w)
        # hanging part: from the end of the scalp path straight down, lying on the back, spreading a little
        E = P[:, -1]; m = 26
        Ls = Lh * rng.uniform(0.75, 1.0, len(E)) ** (0.6 if not wild else 1.5)
        xs_g = np.linspace(c[0] - 0.30, c[0] + 0.30, 61); zs_g = np.linspace(E[:, 2].max() + 0.01, E[:, 2].min() - Lh - 0.05, 70)
        Yb = np.full((len(zs_g), len(xs_g)), np.nan)
        for j, x in enumerate(xs_g): Yb[:, j] = _surface_line(bvh, x, 1.0, zs_g, +1)
        Yb = np.where(np.isnan(Yb), -9, Yb)
        nclump = 600 if not wild else 350
        cid = rng.integers(0, nclump, len(E)); cph = rng.uniform(0, 2 * np.pi, nclump); cam = rng.uniform(0.5, 1.0, nclump)
        layer = rng.uniform(0.003, 0.016, len(E))
        spread = 1.0 + rng.uniform(0.2, 0.6, len(E))
        H_ = np.zeros((len(E), m, 3))
        for i in range(len(E)):
            t = np.linspace(0, 1, m); z = E[i, 2] - Ls[i] * t
            x = c[0] + (E[i, 0] - c[0]) * (1 + (spread[i] - 1) * _ss(0, 0.5, t))
            jx = np.clip(np.searchsorted(xs_g, x), 1, len(xs_g) - 1); jz = np.clip(np.searchsorted(-zs_g, -z), 1, len(zs_g) - 1)
            yb = Yb[jz, jx]
            y = np.empty(m); prev = E[i, 1]
            for k in range(m):
                prev = max(prev, yb[k] + layer[i]); y[k] = prev
            wv = (0.004 + 0.008 * curl) * cam[cid[i]] * np.sin(2 * np.pi * z / (0.05 - 0.015 * curl) + cph[cid[i]]) * _ss(0, 0.3, t)
            H_[i] = np.c_[x + wv, y + 0.3 * wv, z]
        H_ = _push_out(bvh, H_, 0.004 + layer[:, None] * 0.5)
        noise = rng.normal(0, 0.0012 if not wild else 0.003, H_.shape) * np.linspace(0, 1, m)[None, :, None]
        if wild:      # uncombed: clumps that cross and kink, hair standing off the scalp
            ck = rng.normal(0, 0.011, (nclump, 3)); cidw = cid
            P = P + rng.normal(0, 0.0035, P.shape) * np.linspace(0, 1, P.shape[1])[None, :, None] + ck[cidw][:, None, :] * np.sin(np.linspace(0, np.pi, P.shape[1]))[None, :, None]
            H_ = H_ + ck[cidw][:, None, :] * 1.5 * np.linspace(0, 1, m)[None, :, None]
            P = _push_out(bvh, P, 0.003)
        strands += [np.r_[P[i], H_[i, 1:] + noise[i, 1:]] for i in range(len(E))]
    hair = _curves_object(name, strands, mat, rig, body, grey=grey if grey > 0 else None, rng=rng,
                          r_root=0.00011 if not wild else 0.00013)
    if braid is not None:            # for the .glb (braid_cards): the plait's centre line, and which strands are the scalp's
        hair['ry_braid'] = braid; hair['ry_scalp_n'] = n_scalp
    hair_cap(body, rig, w, color if grey <= 0 else ((0.05 + 0.25 * grey),) * 3)
    for o in obs:
        if o is not None: o.matrix_world = mathutils.Matrix.Identity(4)
    _parent_head([o for o in obs if o is not None], rig)
    print(name, kind, 'grey %.2f flowers %s' % (grey, flowers))
    return [hair] + obs

def _bone(rig, name):
    pb = rig.pose.bones[name]; M = rig.matrix_world @ pb.matrix
    return M, rig.matrix_world @ pb.head, rig.matrix_world @ pb.tail

def _back_grid(bvh, c, z_hi, z_lo, half=0.30, nx=61, nz=70):
    """Height map of the back of the posed body: y of the first skin met by rays from behind, on an x / z grid."""
    import numpy as np
    xs = np.linspace(c[0] - half, c[0] + half, nx); zs = np.linspace(z_hi, z_lo, nz)
    Yb = np.full((nz, nx), np.nan)
    for j, x in enumerate(xs): Yb[:, j] = _surface_line(bvh, x, 1.0, zs, +1)
    return xs, zs, np.where(np.isnan(Yb), -9.0, Yb)

def _hang(E, Ls, grid, c, rng, m=26, layer=None, spread=None, curl=0.0, wave=0.004, nclump=500):
    """Hair (or locks) hanging under gravity from the points E: straight down, lying on the back where it meets it,
    spreading sideways a little, with clumped waves.  Returns (len(E), m, 3)."""
    import numpy as np
    xs, zs, Yb = grid; n = len(E)
    layer = rng.uniform(0.003, 0.016, n) if layer is None else layer
    spread = 1.0 + rng.uniform(0.2, 0.6, n) if spread is None else spread
    cid = rng.integers(0, nclump, n); cph = rng.uniform(0, 2 * np.pi, nclump); cam = rng.uniform(0.5, 1.0, nclump)
    out = np.zeros((n, m, 3)); t = np.linspace(0, 1, m)
    for i in range(n):
        z = E[i, 2] - Ls[i] * t
        x = c[0] + (E[i, 0] - c[0]) * (1 + (spread[i] - 1) * _ss(0, 0.5, t))
        jx = np.clip(np.searchsorted(xs, x), 1, len(xs) - 1); jz = np.clip(np.searchsorted(-zs, -z), 1, len(zs) - 1)
        yb = Yb[jz, jx]; y = np.empty(m); prev = E[i, 1]
        for k in range(m):
            prev = max(prev, yb[k] + layer[i]); y[k] = prev
        wv = (wave + 0.008 * curl) * cam[cid[i]] * np.sin(2 * np.pi * z / (0.05 - 0.015 * curl) + cph[cid[i]]) * _ss(0, 0.3, t)
        out[i] = np.c_[x + wv, y + 0.3 * wv, z]
    return out

def _lock_hairs(Cl, rng, per=40, r=0.004, frizz=0.0012, twist=2.5):
    """A matted lock: `per` hairs packed round the lock's centre line Cl (k,3), twisted, with a little frizz."""
    import numpy as np
    k = len(Cl); Tn = np.gradient(Cl, axis=0); Tn /= np.maximum(np.linalg.norm(Tn, axis=1), 1e-9)[:, None]
    a = np.cross(Tn, [0.3, 0.2, 0.93]); a /= np.maximum(np.linalg.norm(a, axis=1), 1e-9)[:, None]; b = np.cross(Tn, a)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Cl, axis=0), axis=1))]
    taper = 1 - 0.55 * _ss(0.6 * s[-1], s[-1], s)
    out = []
    for j in range(per):
        rho = math.sqrt(rng.random()) * r; ps = rng.uniform(0, 2 * np.pi); ang = ps + twist * s / 0.05
        P = Cl + (a * np.cos(ang)[:, None] + b * np.sin(ang)[:, None]) * (rho * taper)[:, None]
        P = P + rng.normal(0, frizz, P.shape) * _ss(0, 0.02, s)[:, None]
        out.append(P)
    return out

def jata(body, rig, grey=0.9, seed=7, locks=300, hang=0.30, hang_len=0.32, name='hair_jata'):
    """Jata: an ascetic's long matted locks, drawn up from all round the hairline and coiled into a tall rounded knot on
    the crown (the jata-mukuta of Indian sculpture), a few locks left hanging down the back to the shoulders.  A layer of
    fine hair combed up under the locks covers the scalp; each lock is a twisted rope of hairs.  grey: share of white hairs."""
    import numpy as np
    rng = np.random.default_rng(seed)
    co, tris, bvh = _posed_mesh(body); hf = _head_frame(body, co); c = hf['c']; ear = hf['ear']
    w = vg_weights(body, 'hair_Caucasian')
    Kc = np.array([c[0], c[1] + 0.010, hf['top'] - 0.010])                  # base of the knot, a little behind the crown
    Hk, rb0, rt0 = 0.070, 0.047, 0.034                                       # knot height, base and top radius (a rounded drum)
    def tgt_ring(R):
        u = R - Kc; phi = np.arctan2(u[:, 1], u[:, 0])
        return Kc + np.c_[np.cos(phi) * rb0, np.sin(phi) * rb0, np.zeros(len(R))]
    strands = []; lock_lines = []                       # lock centre lines and radii, for the .glb (char_build: one card per lock)
    def lock(Cl, per, r, **kw):
        lock_lines.append((np.asarray(Cl, float), float(r)))
        return _lock_hairs(Cl, rng, per=per, r=r, **kw)
    # fine hair combed up from the hairline to the knot: the scalp never shows between the locks
    _, Pf = _scalp_paths(body, rig, co, tris, bvh, hf, tgt_ring, 16000, 9, rng, vol=0.004, part=False, w=w)
    strands += list(Pf + rng.normal(0, 0.0008, Pf.shape) * np.linspace(0, 1, Pf.shape[1])[None, :, None])
    n_fine = len(strands)
    R, P = _scalp_paths(body, rig, co, tris, bvh, hf, tgt_ring, locks, 9, rng, vol=0.007, part=False, w=w)
    low_back = (R[:, 2] < ear[2] + 0.05) & (R[:, 1] > ear[1] - 0.015)
    hanging = low_back & (rng.random(len(R)) < hang / max(low_back.mean(), 1e-3) * 0.5)
    # piled locks: wound round the knot, each a little higher and further in than the last
    hb = rng.uniform(0.10, 1.0, len(R)); turns = rng.uniform(0.6, 1.3, len(R)); inset = rng.uniform(0.0, 0.010, len(R))
    bulge = rng.uniform(-0.004, 0.006, len(R))
    for i in np.nonzero(~hanging)[0]:
        u = P[i, -1] - Kc; ph0 = math.atan2(u[1], u[0]); m = 28; t = np.linspace(0, 1, m)
        h = Hk * hb[i] * t; ph = ph0 + 2 * np.pi * turns[i] * t * (1 if i % 2 else -1)
        f = h / Hk; rr = rb0 - (rb0 - rt0) * f ** 1.5 - inset[i] * t + bulge[i] * np.sin(np.pi * t)
        coil = Kc + np.c_[np.cos(ph) * rr, np.sin(ph) * rr * 0.92, h]
        Cl = _smooth_line(np.r_[P[i, :-1], coil], 2)
        strands += lock(Cl, 34, rng.uniform(0.004, 0.0065), frizz=0.0016)
    # locks wound across the top close the knot in a rounded crown
    for j in range(26):
        ph0 = rng.uniform(0, 2 * np.pi); m = 26; t = np.linspace(0, 1, m)
        ph = ph0 + 2 * np.pi * rng.uniform(0.6, 1.0) * t; rr = rt0 * (1.0 - 0.85 * t) * rng.uniform(0.8, 1.05)
        h = Hk * (0.88 + 0.12 * np.sin(np.pi * 0.5 * t)) + 0.006 * np.cos(np.pi * t)
        strands += lock(Kc + np.c_[np.cos(ph) * rr, np.sin(ph) * rr, h], 34, 0.0045)
    # hanging locks
    idx = np.nonzero(hanging)[0]
    if len(idx):
        def tgt(Rr):
            u = Rr - c; phi = np.arctan2(u[:, 0], u[:, 1]) * 0.5; ze = ear[2] - 0.04
            return np.c_[c[0] + np.sin(phi) * hf['half_w'] * 0.95, c[1] + np.cos(phi) * hf['half_w'] * 0.95, np.full(len(Rr), ze)]
        Rh = R[idx]; T = tgt(Rh); seg = 8
        Ph = np.array([Rh + (T - Rh) * t for t in np.linspace(0, 1, seg)]).transpose(1, 0, 2)
        Ph = _push_out(bvh, Ph, 0.008)
        grid = _back_grid(bvh, c, ear[2], ear[2] - hang_len - 0.1)
        Hh = _hang(Ph[:, -1], hang_len * rng.uniform(0.6, 1.0, len(idx)), grid, c, rng, m=22, layer=rng.uniform(0.006, 0.014, len(idx)), wave=0.003)
        Hh = _push_out(bvh, Hh, 0.007)
        for i in range(len(idx)):
            strands += lock(_smooth_line(np.r_[Ph[i], Hh[i, 1:]], 2), 40, rng.uniform(0.0035, 0.005))
    mat = hair_mat_grey('Jata', melanin=0.93, red=0.35, rough=0.5, ash=0.6)
    grey = min(grey, 0.78)                                   # matted, dusty locks keep some dark hair
    hair = _curves_object(name, strands, mat, rig, body, r_root=0.00013, r_tip=0.00008, grey=grey, rng=rng)
    hair['ry_fine_n'] = n_fine; hair['ry_lock_n'] = [len(L_) for L_, _ in lock_lines]; hair['ry_lock_r'] = [r_ for _, r_ in lock_lines]
    hair['ry_lock_pts'] = np.concatenate([L_ for L_, _ in lock_lines]).ravel().tolist()
    hair_cap(body, rig, w, ((0.04 + 0.12 * grey),) * 3)
    # a cord of twine round the base of the knot
    ring = [Kc + np.array([math.cos(a) * (rb0 + 0.002), math.sin(a) * (rb0 + 0.002) * 0.92, 0.010]) for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)]
    tie = _tie(ring, 0.0024, 'jata_tie', col=(0.10, 0.045, 0.02)); tie.matrix_world = mathutils.Matrix.Identity(4); _parent_head([tie], rig)
    print(name, 'locks', len(R), 'hanging', int(hanging.sum()))
    return [hair, tie]

def beard_curves(body, rig, length=0.16, grey=0.0, seed=9, n=9000, taper=0.55, moustache_len=0.035, width=1.0,
                 curl=0.0, color=None, name='beard_long'):
    """A long beard (sages, old kings): hairs grow out of the beard area and fall down over the throat onto the chest,
    longest at the chin, shorter on the cheeks; they gather towards the middle as they fall (taper 0 = square, 1 = pointed).
    The moustache hairs sweep sideways and down over the corners of the mouth into the beard."""
    import numpy as np
    rng = np.random.default_rng(seed)
    co, tris, bvh = _posed_mesh(body); hf = _head_frame(body, co)
    w = vg_weights(body, beard_group(body).name)
    R, N, _ = _sample_group(co, tris, w, n, rng)
    lip = hf['lip']; cx = hf['c'][0]
    x = R[:, 0] - cx; ax = np.abs(x); sx = np.sign(x + 1e-9)
    above_lip = (R[:, 2] > lip[2] + 0.004) & (ax < 0.04) & (R[:, 1] < lip[1] + 0.03)
    # length: chin longest, falling off towards the ears and up the cheeks
    chin_w = np.exp(-(ax / (0.035 * width)) ** 2) * _ss(lip[2] + 0.01, lip[2] - 0.045, R[:, 2])
    Lr = length * (0.18 + 0.82 * chin_w) * rng.uniform(0.75, 1.0, n)
    Lr = np.where(above_lip, moustache_len * rng.uniform(0.7, 1.0, n), Lr)
    m = 22; t = np.linspace(0, 1, m)
    P = np.zeros((n, m, 3))
    down = np.array([0, 0, -1.0]); fwd = np.array([0, -1.0, 0])
    for i in range(n):
        if above_lip[i]:
            d0 = N[i] * 0.4 + np.array([sx[i] * 0.75, -0.15, -0.55])
        else:
            d0 = N[i] * 0.55 + down * 0.6 + fwd * 0.12
        d0 /= np.linalg.norm(d0)
        pts = [R[i]]; p = R[i].copy(); d = d0.copy(); ds = Lr[i] / (m - 1)
        for k in range(1, m):
            g = down if not above_lip[i] else np.array([sx[i] * 0.4, 0, -1.0])
            d = d + (g / np.linalg.norm(g) - d) * 0.16; d /= np.linalg.norm(d)
            p = p + d * ds
            if not above_lip[i]: p[0] += -(p[0] - cx) * taper * 0.9 / m * _ss(0.2, 1.0, k / (m - 1))   # gather to the middle
            pts.append(p.copy())
        P[i] = pts
    wv = (0.0015 + 0.004 * curl) * np.sin(t[None, :] * (6 + 10 * curl) + rng.uniform(0, 6.28, (n, 1)))
    P[:, :, 0] += wv * _ss(0, 0.3, t)[None, :]
    P[:, 1:] += rng.normal(0, 0.0008, (n, m - 1, 3)) * t[None, 1:, None]
    P = _push_out(bvh, P, 0.0035 + 0.006 * rng.random((n, 1)) * t[None, :])
    P[:, 0] = R
    mat = hair_mat_grey('BeardLong', melanin=0.94, red=0.28, rough=0.35, color=color if grey <= 0 else None)
    return _curves_object(name, list(P), mat, rig, body, r_root=0.00013, r_tip=0.00005, grey=grey if grey > 0 else None, rng=rng)

MOUSTACHE_STYLES = ('trim', 'full', 'droop', 'curl', 'thin')

def moustache_curves(body, rig, vg, style='full', length=0.016, density=1.0, grey=0.0, seed=11, spread=1.0, name='moustache'):
    """Moustache as explicit hairs growing from the moustache area (vertex group vg, posed body), each side combed
    outwards and down from the middle of the lip:
       trim  short and neat, along the lip        thin   sparse, narrow
       full  thick, over the edge of the upper lip droop  the ends hang down past the corners of the mouth
       curl  the ends sweep out and turn up (the warrior's moustache of Indian sculpture and painting)."""
    import numpy as np
    rng = np.random.default_rng(seed)
    co, tris, bvh = _posed_mesh(body); hf = _head_frame(body, co)
    w = vg_weights(body, vg.name)
    if w.sum() <= 0: return None
    n = int(2600 * density * (0.6 if style == 'thin' else 1.0))
    R, N, _ = _sample_group(co, tris, w, n, rng)
    cx = hf['c'][0]; x = R[:, 0] - cx; sx = np.sign(x + 1e-9); half = np.abs(x).max() + 1e-6; fx = np.abs(x) / half   # 0 middle .. 1 corner
    m = 12; t = np.linspace(0, 1, m)
    L = length * rng.uniform(0.7, 1.0, n) * (0.75 + 0.5 * fx)
    if style == 'droop': L *= 1.0 + 1.2 * fx ** 2
    if style == 'curl': L *= 1.0 + 0.9 * fx ** 3
    if style == 'trim': L *= 0.75
    P = np.zeros((n, m, 3))
    for i in range(n):
        out_ = 0.45 + 0.5 * fx[i]
        d = N[i] * 0.35 + np.array([sx[i] * out_ * spread, -0.25, -0.8]); d /= np.linalg.norm(d)
        if style == 'curl': g_end = np.array([sx[i] * 0.80, -0.08, 0.45 * fx[i] ** 2 - 0.30])
        elif style == 'droop': g_end = np.array([sx[i] * 0.15, -0.05, -1.0])
        else: g_end = np.array([sx[i] * 0.55, -0.05, -0.85])
        g_end /= np.linalg.norm(g_end)
        p = R[i].copy(); pts = [p.copy()]
        for k in range(1, m):
            d = d + (g_end - d) * (0.10 + 0.25 * t[k]); d /= np.linalg.norm(d)
            p = p + d * L[i] / (m - 1); pts.append(p.copy())
        P[i] = pts
    P[:, 1:] += rng.normal(0, 0.0003, (n, m - 1, 3))
    P = _push_out(bvh, P, 0.0012 + 0.0025 * t[None, :])
    P[:, 0] = R
    mat = hair_mat_grey('Moustache', melanin=0.95, red=0.25, rough=0.35)
    return _curves_object(name, list(P), mat, rig, body, r_root=0.00015 if style != 'thin' else 0.00011, r_tip=0.00005,
                          grey=grey if grey > 0 else None, rng=rng)


# ---------------------------------------------------------------- real skin, eyebrows and eyes for MPFB bodies
# A face reads as a real person, not a doll, through many small irregularities: skin colour that changes over the face
# (redder cheeks, nose, ears and lips; darker round the eyes and on the lids; a beard shadow on men), blotches, moles and
# pores, shine that changes (oily forehead and nose, dry cheeks, wet lips), light scattering under the skin, fine lines
# that deepen with age, and brows made of single hairs with soft edges.  All of it is procedural: zone weights per vertex
# from the face rig's vertex groups (attributes 'ry_rest', 'ry_zone', 'ry_age'), noise and line patterns in the shader,
# the brow hairs drawn into a small texture.  The .glb gets the skin colour baked into a texture (char_build.export_glb).

def face_landmarks_mpfb(body):
    """Rest-pose face landmarks of an MPFB body (left side, x > 0; face looks to -Y), from the Rigify face groups."""
    import numpy as np
    co = np.array([v.co[:] for v in body.data.vertices])
    def cen(pref):
        w = _wsum(body, pref); return (co * w[:, None]).sum(0) / max(w.sum(), 1e-9)
    lid_t, lid_b = cen(('DEF-lid.T.L',)), cen(('DEF-lid.B.L',))
    eye = (lid_t + lid_b) / 2
    outer = (cen(('DEF-lid.T.L.003',)) + cen(('DEF-lid.B.L',))) / 2
    inner = (cen(('DEF-lid.T.L',)) + cen(('DEF-lid.B.L.003',))) / 2
    lip_c = (cen(('DEF-lip.T.L.001',)) + cen(('DEF-lip.B.L.001',))) / 2
    return dict(co=co, eye=eye, outer=outer, inner=inner, brow=cen(('DEF-brow.T.L.002', 'DEF-brow.T.L.001')),
                nose_tip=cen(('DEF-nose.002',)), ala=cen(('DEF-nose.L',)), mouth=lip_c, lip_mid=cen(('DEF-lip.T.L', 'DEF-lip.B.L')),
                chin=cen(('DEF-chin',)), cheek=cen(('DEF-cheek.T.L.001', 'DEF-cheek.T.L')), ear=cen(('DEF-ear.L',)),
                forehead=cen(('DEF-forehead.L', 'DEF-forehead.L.001')), jaw=cen(('DEF-jaw.L',)))

def _g3(co, c, s):
    """Gaussian blob of per-axis widths s (metres) round c, on the mirrored (|x|) points co."""
    import numpy as np
    d = (co - np.asarray(c)) / np.asarray(s, float)
    return np.exp(-0.5 * (d * d).sum(1))

def skin_zones_mpfb(body, female=False, years=30.0, beard='none'):
    """Per-vertex zone weights of the face (rest pose), as point attributes the skin shader reads:
       ry_rest  the rest position (the shader's noise and line patterns stick to the skin when it moves);
       ry_zone  R flush (cheeks, nose, ears, chin), G darker round the eyes, B beard shadow (men), A oily T-zone;
       ry_age   R forehead lines, G crow's feet, B nose-to-mouth folds, A lines under the eyes (scaled by age in the shader).
    Returns the landmarks."""
    import numpy as np
    lm = face_landmarks_mpfb(body); co = lm['co'].copy(); n = len(co)
    m = co.copy(); m[:, 0] = np.abs(m[:, 0])
    head = np.clip(_wsum(body, ('DEF-spine.006', 'DEF-brow', 'DEF-lid', 'DEF-nose', 'DEF-cheek', 'DEF-lip', 'DEF-chin', 'DEF-jaw',
                                'DEF-forehead', 'DEF-temple', 'DEF-ear', 'DEF-eye')), 0, 1)
    neck = np.clip(_wsum(body, ('DEF-spine.005', 'DEF-spine.004')), 0, 1)
    ears = np.clip(_wsum(body, ('DEF-ear',)), 0, 1)
    E, O, B, N, M, C, K = lm['eye'], lm['outer'], lm['brow'], lm['nose_tip'], lm['mouth'], lm['chin'], lm['cheek']
    front = _ss(lm['ear'][1] - 0.01, lm['ear'][1] - 0.035, m[:, 1])              # 1 in front of the ears
    # R: flush - the apples of the cheeks, the nose tip and wings, the ears, a little on the chin and the forehead
    cheek_c = (K[0] + 0.004, K[1] - 0.004, K[2] - 0.006)
    flush = 0.9 * _g3(m, cheek_c, (0.014, 0.02, 0.013)) + 0.6 * _g3(m, (0.0, N[1], N[2] + 0.004), (0.012, 0.02, 0.012))
    flush += 0.5 * _g3(m, lm['ala'], (0.008, 0.02, 0.008)) + 0.30 * _g3(m, (0.0, C[1], C[2] + 0.004), (0.014, 0.02, 0.010))
    flush += 0.15 * _g3(m, (0.0, lm['forehead'][1], lm['forehead'][2]), (0.03, 0.03, 0.012)) + 0.75 * ears
    flush *= head
    # G: darker round the eyes (common in South Asian faces): under the eye, the inner corner, the socket under the brow
    peri = 1.0 * _g3(m, (E[0] - 0.002, E[1], E[2] - 0.009), (0.013, 0.02, 0.0065)) + 0.8 * _g3(m, lm['inner'] + np.array([-0.003, 0, 0]), (0.005, 0.02, 0.007))
    peri += 0.55 * _g3(m, (E[0], E[1], E[2] + 0.008), (0.014, 0.02, 0.005)) + 0.3 * _g3(m, (O[0] + 0.004, O[1], O[2]), (0.006, 0.02, 0.008))
    peri *= head
    # B: beard shadow (men): upper lip, cheeks under the cheekbone, jaw, chin and under the jaw; nothing above the line
    # from the nose wing to the ear lobe
    shadow = np.zeros(n)
    if not female:
        top = lm['ala'][2] - 0.006 + (lm['ear'][2] - 0.012 - (lm['ala'][2] - 0.006)) * _ss(lm['ala'][1], lm['ear'][1] - 0.02, m[:, 1])
        top = np.where(m[:, 0] < lm['ala'][0] + 0.006, lm['ala'][2] - 0.010, top)                 # upper lip: below the nose
        shadow = _ss(top + 0.004, top - 0.006, m[:, 2]) * _ss(C[2] - 0.065, C[2] - 0.03, m[:, 2]) * front
        shadow *= np.clip(head + neck * _ss(C[2] - 0.065, C[2] - 0.035, m[:, 2]), 0, 1) * (1 - ears)
        shadow *= {'none': 0.55, 'stubble': 1.0, 'moustache': 0.65}.get(beard, 0.8)
    # A: oily T-zone - forehead centre, the nose ridge and tip, the chin
    tz = 0.8 * _g3(m, (0.0, lm['forehead'][1], lm['forehead'][2]), (0.022, 0.04, 0.018)) + 1.0 * _g3(m, (0.0, N[1], (N[2] + B[2]) / 2), (0.008, 0.03, 0.025))
    tz += 0.5 * _g3(m, (0.0, C[1], C[2]), (0.012, 0.02, 0.012))
    tz *= head
    # age lines: where each kind can appear (the pattern itself is drawn in the shader)
    fh = _ss(B[2] + 0.006, B[2] + 0.014, m[:, 2]) * _ss(B[2] + 0.055, B[2] + 0.035, m[:, 2]) * _ss(0.058, 0.040, m[:, 0]) * head * front
    cr = _g3(m, (O[0] + 0.012, O[1] + 0.006, O[2]), (0.008, 0.02, 0.010)) * head
    nl = _g3(m, ((lm['ala'][0] + M[0]) / 2 + 0.006, (lm['ala'][1] + M[1]) / 2, (lm['ala'][2] + M[2]) / 2 - 0.004), (0.012, 0.02, 0.016)) * head
    ue = _g3(m, (E[0] + 0.001, E[1], E[2] - 0.010), (0.010, 0.02, 0.005)) * head
    me = body.data
    for nm, typ in (('ry_rest', 'FLOAT_VECTOR'), ('ry_zone', 'FLOAT_COLOR'), ('ry_age', 'FLOAT_COLOR')):
        if nm in me.attributes: me.attributes.remove(me.attributes[nm])
        me.attributes.new(nm, typ, 'POINT')
    me.attributes['ry_rest'].data.foreach_set('vector', co.astype(np.float32).ravel())
    z = np.stack([np.clip(flush, 0, 1), np.clip(peri, 0, 1), np.clip(shadow, 0, 1), np.clip(tz, 0, 1)], 1)
    a = np.stack([np.clip(fh, 0, 1), np.clip(cr, 0, 1), np.clip(nl, 0, 1), np.clip(ue, 0, 1)], 1)
    me.attributes['ry_zone'].data.foreach_set('color', z.astype(np.float32).ravel())
    me.attributes['ry_age'].data.foreach_set('color', a.astype(np.float32).ravel())
    print('skin zones: flush %.0f, eyes %.0f, beard shadow %.0f, T-zone %.0f verts' % tuple((z > 0.3).sum(0)))
    return lm

class _Nodes:
    """Small helper to write shader node graphs: n(type, inputs..., props) -> node; m(op, a, b) -> math socket."""
    def __init__(self, nt): self.nt = nt; self.x = 0
    def n(self, typ, ins=None, **props):
        nd = self.nt.nodes.new(typ); nd.location = (self.x, 0); self.x += 30
        for k, v in props.items(): setattr(nd, k, v)
        for k, v in (ins or {}).items(): self.put(nd.inputs[k], v)
        return nd
    def put(self, sock, v):
        if hasattr(v, 'is_output') or hasattr(v, 'links'):
            self.nt.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and hasattr(sock, 'default_value') and len(sock.default_value) == 4 and len(v) == 3:
            sock.default_value = (*v, 1.0)
        else: sock.default_value = v
    def m(self, op, a, b=0.0, c=None, clamp=False):
        nd = self.n('ShaderNodeMath', operation=op, use_clamp=clamp)
        self.put(nd.inputs[0], a); self.put(nd.inputs[1], b)
        if c is not None: self.put(nd.inputs[2], c)
        return nd.outputs[0]
    def v(self, op, a, b=(0, 0, 0)):
        nd = self.n('ShaderNodeVectorMath', operation=op); self.put(nd.inputs[0], a); self.put(nd.inputs[1], b)
        return nd.outputs['Value' if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else 'Vector']
    def mix(self, a, b, f, blend='MIX'):
        nd = self.n('ShaderNodeMix', data_type='RGBA', blend_type=blend)
        self.put(nd.inputs[0], f); self.put(nd.inputs[6], a); self.put(nd.inputs[7], b)
        return nd.outputs[2]
    def ramp(self, x, a, b):                      # smoothstep(a, b, x) with a map range
        nd = self.n('ShaderNodeMapRange', interpolation_type='SMOOTHSTEP'); self.put(nd.inputs[0], x)
        nd.inputs[1].default_value = a; nd.inputs[2].default_value = b; return nd.outputs[0]

def _mpfb_mask(N, name, uv):
    """Value (0..1) of one of MPFB's CC0 UV masks of the MakeHuman body (lips, eyelids, ears, nails, ...)."""
    import sys
    mod = sys.modules.get('bl_ext.user_default.mpfb')
    if mod is None: return None
    p = os.path.join(os.path.dirname(mod.__file__), 'data', 'textures', 'mpfb_%s.jpg' % name)
    if not os.path.exists(p): return None
    im = bpy.data.images.load(p, check_existing=True); im.colorspace_settings.name = 'Non-Color'
    t = N.n('ShaderNodeTexImage', {'Vector': uv}, image=im, interpolation='Linear')
    return t.outputs['Color']

def real_skin_mpfb(body, color=(0.30, 0.125, 0.065), female=False, years=30.0, beard='none', seed=1, k=0.52):
    """Replace MPFB's layered skin with one Principled skin that varies over the face (skin_zones_mpfb): colour zones,
    blotches, moles and pores, oily and dry shine, subsurface scattering for brown skin, and fine lines with age.
    `color` is the roster skin colour (linear RGB), scaled by k as tune_skin_mpfb did, so the tone stays the same."""
    import numpy as np
    lm = skin_zones_mpfb(body, female, years, beard)
    rng = np.random.default_rng(seed)
    age = float(np.clip((years - 28.0) / 45.0, 0.0, 1.0))                   # 0 young .. 1 old (73+)
    c = np.array(color, float) * k
    c = c * 0.85 + c.mean() * 0.15                                          # a little less orange than the raw value
    old = body.material_slots[0].material if body.material_slots else None
    m = bpy.data.materials.new('Human.body'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    if old is not None:
        old.name = 'Human.body.mpfb'; m.name = 'Human.body'
    N = _Nodes(nt)
    out = N.n('ShaderNodeOutputMaterial'); pr = N.n('ShaderNodeBsdfPrincipled', subsurface_method='RANDOM_WALK_SKIN')
    rest = N.n('ShaderNodeAttribute', attribute_name='ry_rest', attribute_type='GEOMETRY').outputs['Vector']
    zone = N.n('ShaderNodeAttribute', attribute_name='ry_zone', attribute_type='GEOMETRY')
    agea = N.n('ShaderNodeAttribute', attribute_name='ry_age', attribute_type='GEOMETRY')
    zs = N.n('ShaderNodeSeparateColor', {'Color': zone.outputs['Color']}); za = zone.outputs['Alpha']
    As = N.n('ShaderNodeSeparateColor', {'Color': agea.outputs['Color']}); aa = agea.outputs['Alpha']
    flush, peri, shadow, tzone = zs.outputs[0], zs.outputs[1], zs.outputs[2], za
    uv = N.n('ShaderNodeUVMap', uv_map=body.data.uv_layers[0].name if body.data.uv_layers else 'UVMap').outputs[0]
    P = N.v('ADD', rest, tuple(rng.uniform(-50, 50, 3)))                     # seeded: every character's skin differs
    def noise(scale, detail=3.0, rough=0.55, dist=0.0):
        t = N.n('ShaderNodeTexNoise', {'Vector': P, 'Scale': scale, 'Detail': detail, 'Roughness': rough, 'Distortion': dist})
        return t.outputs['Fac']
    # ---- colour
    m1, m2, m3, m4 = noise(5.0, 3.0), noise(38.0, 4.0), noise(13.0, 2.0), noise(260.0, 2.0, 0.5)
    val = N.m('MULTIPLY_ADD', N.m('SUBTRACT', m1, 0.5), 0.55 + 0.45 * age, 1.0)   # (noise Fac stays mostly in 0.35..0.65)
    val = N.m('MULTIPLY_ADD', N.m('SUBTRACT', m2, 0.5), 0.40 + 0.20 * age, val)
    val = N.m('MULTIPLY_ADD', N.m('SUBTRACT', m4, 0.5), 0.30, val)             # fine speckle: no airbrushed look
    base = N.n('ShaderNodeRGB'); base.outputs[0].default_value = (*c, 1.0)
    col = N.mix(base.outputs[0], N.n('ShaderNodeCombineColor', {'Red': val, 'Green': val, 'Blue': val}).outputs[0], 1.0, 'MULTIPLY')
    hue = N.m('SUBTRACT', m3, 0.5)                                           # slight shifts to red / to yellow
    col = N.mix(col, N.n('ShaderNodeCombineColor', {'Red': N.m('MULTIPLY_ADD', hue, 0.16, 1.0), 'Green': 1.0,
                                                     'Blue': N.m('MULTIPLY_ADD', hue, -0.20, 1.0)}).outputs[0], 1.0, 'MULTIPLY')
    # moles, freckles and (old) age spots: rare small dark cells
    vor = N.n('ShaderNodeTexVoronoi', {'Vector': P, 'Scale': 70.0, 'Randomness': 1.0})
    rare = N.m('GREATER_THAN', N.n('ShaderNodeSeparateColor', {'Color': vor.outputs['Color']}).outputs[0], 0.965 - 0.03 * age)
    spot = N.m('MULTIPLY', rare, N.ramp(vor.outputs['Distance'], 0.16 + 0.10 * age, 0.06))
    col = N.mix(col, (0.55, 0.45, 0.40), N.m('MULTIPLY', spot, 0.55), 'MULTIPLY')
    # pores: tiny darker pits, larger and stronger on the nose and cheeks
    pv = N.n('ShaderNodeTexVoronoi', {'Vector': P, 'Scale': 1500.0, 'Randomness': 0.9})
    pore = N.ramp(pv.outputs['Distance'], 0.32, 0.12)
    pore_k = N.m('MULTIPLY_ADD', N.m('ADD', flush, tzone, clamp=True), 0.6, 0.4)
    col = N.mix(col, (0.86, 0.82, 0.80), N.m('MULTIPLY', pore, pore_k), 'MULTIPLY')
    # zones
    col = N.mix(col, (1.10, 0.80, 0.76), N.m('MULTIPLY', flush, 0.75), 'MULTIPLY')          # flush: redder, a little darker
    col = N.mix(col, (0.72, 0.67, 0.71), N.m('MULTIPLY', peri, 0.85 + 0.15 * age), 'MULTIPLY')   # round the eyes: darker, a little violet
    col = N.mix(col, (0.80, 0.83, 0.88), N.m('MULTIPLY', shadow, 0.9), 'MULTIPLY')           # beard shadow: grey-blue
    for nm, tint, f in (('eyelids', (0.80, 0.75, 0.77), 0.9), ('ears', (1.04, 0.86, 0.84), 0.6)):
        mk = _mpfb_mask(N, nm, uv)
        if mk is not None: col = N.mix(col, tint, N.m('MULTIPLY', N.n('ShaderNodeRGBToBW', {'Color': mk}).outputs[0], f), 'MULTIPLY')
    lips = None; lm_ = _mpfb_mask(N, 'lips', uv)
    if lm_ is not None:
        lips = N.ramp(N.n('ShaderNodeRGBToBW', {'Color': lm_}).outputs[0], 0.15, 0.75)
        lip_col = N.mix(col, (0.60, 0.40, 0.44) if female else (0.60, 0.43, 0.46), 1.0, 'MULTIPLY')
        lip_col = N.mix(lip_col, N.n('ShaderNodeCombineColor', {'Red': N.m('MULTIPLY_ADD', m2, 0.25, 0.88), 'Green': N.m('MULTIPLY_ADD', m2, 0.25, 0.88),
                                                                 'Blue': N.m('MULTIPLY_ADD', m2, 0.25, 0.88)}).outputs[0], 1.0, 'MULTIPLY')
        col = N.mix(col, lip_col, lips)
    nails = None
    for nm in ('fingernails', 'toenails'):
        mk = _mpfb_mask(N, nm, uv)
        if mk is None: continue
        mv = N.n('ShaderNodeRGBToBW', {'Color': mk}).outputs[0]; nails = mv if nails is None else N.m('MAXIMUM', nails, mv)
    if nails is not None:
        col = N.mix(col, (min(1, c[0] * 1.7 + 0.08), min(1, c[1] * 1.7 + 0.06), min(1, c[2] * 1.7 + 0.05)), N.ramp(nails, 0.2, 0.7))
    for nm, f in (('aureolae', 0.6), ('genitals', 0.75)):
        mk = _mpfb_mask(N, nm, uv)
        if mk is not None: col = N.mix(col, (f, f * 0.9, f * 0.88), N.n('ShaderNodeRGBToBW', {'Color': mk}).outputs[0], 'MULTIPLY')
    # ---- age lines: patterns on the rest position round the landmarks, only where ry_age allows, deeper with age
    ax = N.m('ABSOLUTE', N.n('ShaderNodeSeparateXYZ', {'Vector': rest}).outputs[0])
    zz = N.n('ShaderNodeSeparateXYZ', {'Vector': rest}).outputs[2]
    a_line = 0.12 + 0.88 * age ** 1.4                                        # faint creases when young, deep lines when old
    # (a Wave texture's period is 2 pi / (20 scale) in its input's units)
    fw = N.n('ShaderNodeTexWave', {'Vector': P, 'Scale': 6.283 / (20 * 0.0105), 'Distortion': 3.0, 'Detail': 2.0, 'Detail Scale': 0.05},
             wave_type='BANDS', bands_direction='Z', wave_profile='SIN')
    forehead = N.m('MULTIPLY', N.m('POWER', N.m('SUBTRACT', 1.0, fw.outputs['Fac']), 3.5), As.outputs[0])
    O = lm['outer']; E_ = lm['eye']
    dx = N.m('SUBTRACT', ax, float(O[0])); dz = N.m('SUBTRACT', zz, float(O[2]))
    ang = N.m('ARCTAN2', dz, dx); rad = N.m('SQRT', N.m('ADD', N.m('MULTIPLY', dx, dx), N.m('MULTIPLY', dz, dz)))
    cw = N.n('ShaderNodeTexWave', {'Vector': N.n('ShaderNodeCombineXYZ', {'X': ang, 'Y': N.m('MULTIPLY', rad, 40.0), 'Z': 0.0}).outputs[0],
                                   'Scale': 1.6, 'Distortion': 2.0, 'Detail': 1.0}, wave_type='BANDS', bands_direction='X', wave_profile='SIN')
    crows = N.m('MULTIPLY', N.m('MULTIPLY', N.m('POWER', N.m('SUBTRACT', 1.0, cw.outputs['Fac']), 6.0), As.outputs[1]), N.ramp(rad, 0.004, 0.009))
    Al, Mo = lm['ala'], lm['mouth']
    t = N.m('SUBTRACT', float(Al[2]), zz)                                    # 0 at the nose wing, grows downwards
    curve = N.m('ADD', float(Al[0] + 0.004), N.m('ADD', N.m('MULTIPLY', t, 0.30), N.m('MULTIPLY', N.m('MULTIPLY', t, t), 6.0)))
    dd = N.m('DIVIDE', N.m('SUBTRACT', ax, curve), 0.0022)
    fold = N.m('MULTIPLY', N.m('EXPONENT', N.m('MULTIPLY', N.m('MULTIPLY', dd, dd), -1.0)), As.outputs[2])
    fold = N.m('MULTIPLY', fold, N.ramp(t, -0.002, 0.004))
    uw = N.n('ShaderNodeTexWave', {'Vector': N.v('SUBTRACT', N.n('ShaderNodeCombineXYZ', {'X': ax, 'Y': 0.0, 'Z': zz}).outputs[0], (float(E_[0]), 0.0, float(E_[2]))),
                                   'Scale': 6.283 / (20 * 0.0032), 'Distortion': 1.5, 'Detail': 1.0}, wave_type='RINGS', rings_direction='Y', wave_profile='SIN')
    under = N.m('MULTIPLY', N.m('POWER', N.m('SUBTRACT', 1.0, uw.outputs['Fac']), 6.0), aa)
    lines = N.m('ADD', N.m('ADD', N.m('MULTIPLY', forehead, 0.8), N.m('MULTIPLY', crows, 0.7)), N.m('ADD', N.m('MULTIPLY', fold, 1.2), N.m('MULTIPLY', under, 0.5 * age)))
    broken = N.ramp(N.n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 28.0, 'Detail': 2.0}).outputs['Fac'], 0.30, 0.68)
    lines = N.m('MULTIPLY', N.m('MULTIPLY', lines, a_line), broken)          # lines fade in and out along their length
    col = N.mix(col, (0.76, 0.70, 0.68), N.m('MULTIPLY', lines, 0.6 + 0.3 * age, clamp=True), 'MULTIPLY')
    alb = N.n('ShaderNodeMix', data_type='RGBA', blend_type='MIX', label='ry_albedo', name='ry_albedo')
    N.put(alb.inputs[0], 0.0); N.put(alb.inputs[6], col); N.put(alb.inputs[7], col)
    albedo = alb.outputs[2]
    # ---- roughness: oily T-zone, wet lips, drier with age, a little noise and the pores
    r = N.m('MULTIPLY_ADD', N.m('SUBTRACT', m2, 0.5), 0.35, 0.50 + 0.06 * age)
    r = N.m('MULTIPLY_ADD', tzone, -0.16, r)
    r = N.m('MULTIPLY_ADD', pore, 0.08, r)
    if lips is not None: r = N.m('MULTIPLY_ADD', N.m('SUBTRACT', 0.40, r), lips, r)       # moist lips
    if nails is not None: r = N.m('MULTIPLY_ADD', N.ramp(nails, 0.2, 0.7), -0.3, r)
    # ---- relief: pores and fine skin texture, then the lines
    micro = N.n('ShaderNodeTexNoise', {'Vector': P, 'Scale': 700.0, 'Detail': 6.0, 'Roughness': 0.6}).outputs['Fac']
    h1 = N.m('ADD', N.m('MULTIPLY', pore, N.m('MULTIPLY', pore_k, -1.0)), N.m('MULTIPLY', micro, 0.8))
    b1 = N.n('ShaderNodeBump', {'Strength': 0.75, 'Distance': 0.0004, 'Height': h1})
    b2 = N.n('ShaderNodeBump', {'Strength': 0.45 + 0.4 * age, 'Distance': 0.0007 + 0.0005 * age, 'Height': N.m('MULTIPLY', lines, -1.0), 'Normal': b1.outputs[0]})
    big = N.n('ShaderNodeBump', {'Strength': 0.25, 'Distance': 0.003, 'Height': m2, 'Normal': b2.outputs[0]})
    N.put(pr.inputs['Base Color'], albedo); N.put(pr.inputs['Roughness'], r); N.put(pr.inputs['Normal'], big.outputs[0])
    for kk, vv in (('Subsurface Weight', 1.0), ('Subsurface Radius', (1.0, 0.32, 0.16)), ('Subsurface Scale', 0.0022),
                   ('Subsurface IOR', 1.4), ('Subsurface Anisotropy', 0.8), ('IOR', 1.4), ('Specular IOR Level', 0.42),
                   ('Sheen Weight', 0.06), ('Sheen Roughness', 0.45), ('Sheen Tint', (0.9, 0.82, 0.78)), ('Coat Weight', 0.0)):
        pr.inputs[kk].default_value = vv if not (isinstance(vv, tuple) and len(pr.inputs[kk].default_value) == 4) else (*vv, 1.0)
    N.put(out.inputs['Surface'], pr.outputs[0])
    m['cm_color'] = tuple(float(v) for v in c); m['ry_bake'] = 1                # flat colour fallback; char_build bakes the albedo
    if body.material_slots: body.material_slots[0].material = m
    else: body.data.materials.append(m)
    if old is not None and old.users == 0: bpy.data.materials.remove(old)
    print('real skin: colour %s, age %.2f, beard %s' % (tuple(round(float(v), 3) for v in c), age, beard))
    return m

def _srgb(c):
    import numpy as np
    c = np.clip(c, 0, 1); return np.where(c <= 0.0031308, c * 12.92, 1.055 * np.power(c, 1 / 2.4) - 0.055)

def brow_texture(name, seed=11, color=None, grey=0.0, female=False, length_mm=(55.0, 55.0), half_mm=7.0, W=1024, H=256):
    """RGBA image of the two brows (bottom half of the image: left brow, top half: right brow), drawn hair by hair.
    Strip space: u along the brow from the inner end (0) to the tail (1), v across from bottom (-1) to top (+1), the strip
    `length_mm` long and 2 * `half_mm` high.  Hairs at the inner end stand up, along the body they lie outwards, the lower
    ones rising and the upper ones falling a little (they meet in the middle, as real brows do), the tail is thin and sparse.
    Thicker, longer and denser on men.  `grey` is the share of white hairs.  Colours are stored sRGB (glTF wants that)."""
    import numpy as np
    rng = np.random.default_rng(seed)
    base = np.array(color if color is not None else (0.016, 0.012, 0.010), float)
    if max(base) > 0.08: base = np.array((0.02, 0.016, 0.013))            # grey hair colour of old people: the white comes per hair
    img = np.zeros((2 * H, W, 4), np.float32)
    th = (3.6, 4.0, 2.8, 1.0) if female else (4.6, 5.0, 3.6, 1.3)          # half thickness (mm) at u = 0, 0.12, 0.6, 1
    for row in range(2):
        Ls = float(length_mm[row]); su, sv = W / Ls, H / (2.0 * half_mm)
        r = np.random.default_rng(seed * 7 + row * 13 + 1)
        tU = lambda u: np.interp(u, [0, 0.12, 0.6, 1.0], th)
        dens = lambda u: np.interp(u, [0, 0.1, 0.5, 0.85, 1.0], [0.55, 1.0, 1.0, 0.55, 0.25])
        arch = lambda u: 0.9 * np.sin(np.pi * np.clip(u * 1.15, 0, 1)) - 0.4       # the arch rises a little before the tail
        n_h = int((640 if female else 760) * (0.92 + 0.16 * r.random()))
        # roots: area-weighted along u, gathered to the middle across
        u = r.random(n_h * 4); keep = r.random(n_h * 4) < dens(u) * tU(u) / th[1]; u = u[keep][:n_h]; n_h = len(u)
        vn = np.clip(r.normal(0, 0.5, n_h), -1.1, 1.1)
        vroot = arch(u) + vn * tU(u)
        t_low = np.interp(u, [0, 0.15, 0.4, 0.8, 1], [85, 48, 26, 12, 2]); t_up = np.interp(u, [0, 0.15, 0.4, 0.8, 1], [75, 28, 6, -12, -20])
        ang = np.radians(t_low + (t_up - t_low) * np.clip((vn + 1) / 2, 0, 1) + r.normal(0, 7, n_h))
        Lh = np.interp(u, [0, 0.15, 0.6, 1], [5.5, 8.5, 8.0, 5.0] if not female else [4.5, 6.5, 6.0, 4.0]) * r.uniform(0.7, 1.2, n_h)
        wid = (0.085 if not female else 0.07) * r.uniform(0.75, 1.2, n_h)
        bend = -0.35 * ang * r.uniform(0.5, 1.3, n_h)                         # tips lie down along the brow
        shade = r.uniform(0.55, 1.35, n_h); white = r.random(n_h) < grey
        A = np.zeros((H, W)); C = np.zeros((H, W, 3)); Ws = np.zeros((H, W))
        K = 8
        for i in range(n_h):
            s = np.linspace(0, 1, K)
            a_ = ang[i] + bend[i] * s * s
            du = np.cumsum(np.r_[0, np.cos(a_[:-1])]) * Lh[i] / (K - 1); dv = np.cumsum(np.r_[0, np.sin(a_[:-1])]) * Lh[i] / (K - 1)
            pu = (u[i] * Ls + du) * su; pv = (vroot[i] + half_mm + dv) * sv
            wpx = wid[i] * (1 - 0.75 * s) * (su + sv) / 2
            x0, x1 = int(max(0, pu.min() - 3)), int(min(W, pu.max() + 4)); y0, y1 = int(max(0, pv.min() - 3)), int(min(H, pv.max() + 4))
            if x1 <= x0 or y1 <= y0: continue
            X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
            P = np.stack([X.ravel(), Y.ravel()], 1)[:, None, :]
            a0 = np.stack([pu[:-1], pv[:-1]], 1)[None]; b0 = np.stack([pu[1:], pv[1:]], 1)[None]; ab = b0 - a0
            t = np.clip(((P - a0) * ab).sum(2) / np.maximum((ab * ab).sum(2), 1e-9), 0, 1)
            d = np.linalg.norm(P - (a0 + ab * t[..., None]), axis=2)
            w = wpx[:-1][None] + (wpx[1:] - wpx[:-1])[None] * t
            sig = np.maximum(0.5, w * 0.5); op = np.minimum(1.0, w / (sig * 2.2)) * 0.95
            a = (op * np.exp(-0.5 * (d / sig) ** 2)).max(1).reshape(Y.shape)
            col = np.array((0.36, 0.34, 0.32)) * r.uniform(0.7, 1.1) if white[i] else base * shade[i]
            C[y0:y1, x0:x1] += a[..., None] * col; Ws[y0:y1, x0:x1] += a
            A[y0:y1, x0:x1] = 1 - (1 - A[y0:y1, x0:x1]) * (1 - a)
        # a faint soft shadow of fine hairs under the brow, so the skin between the hairs reads a little darker
        U, V = np.meshgrid((np.arange(W) + 0.5) / su / Ls, (np.arange(H) + 0.5) / sv - half_mm)
        soft = np.exp(-0.5 * ((V - arch(U)) / (tU(U) * 0.9)) ** 2) * dens(U) * 0.16
        hair = np.where(Ws[..., None] > 1e-6, C / np.maximum(Ws, 1e-6)[..., None], base)
        At = 1 - (1 - A) * (1 - soft)
        colr = (A[..., None] * hair + (soft * (1 - A))[..., None] * base * 1.4) / np.maximum(At, 1e-6)[..., None]
        edge = _ss(0.0, 0.03, U) * _ss(1.0, 0.95, U) * _ss(half_mm, half_mm * 0.8, np.abs(V))
        img[row * H:(row + 1) * H, :, :3] = _srgb(colr); img[row * H:(row + 1) * H, :, 3] = At * edge
    im = bpy.data.images.get(name) or bpy.data.images.new(name, W, 2 * H, alpha=True)
    if im.size[0] != W or im.size[1] != 2 * H: im.scale(W, 2 * H)
    im.pixels.foreach_set(img.ravel()); im.update(); im.alpha_mode = 'STRAIGHT'
    im.file_format = 'PNG'; im.pack()
    return im

def brow_cards(body, rig, color=None, female=False, grey=0.0, seed=11, half_mm=None, name='brows'):
    """Eyebrows as two thin strips lying 0.45 mm over the brow ridge, with brow_texture's hairs (soft edges, single hairs)
    in their alpha: real-looking in renders and the same in the .glb (where particle hair does not go).  The strips follow
    the arc of the face rig's DEF-brow.T groups, built on the rest body and moved onto the posed body triangle by triangle;
    parented to the head bone like the hair cap."""
    import numpy as np, bmesh
    from mathutils.bvhtree import BVHTree
    V_ = mathutils.Vector
    half_mm = half_mm or (6.0 if female else 7.0); hs = half_mm / 1000.0
    me = body.data; me.calc_loop_triangles()
    rest = np.array([v.co[:] for v in me.vertices]); tris = np.array([t.vertices[:] for t in me.loop_triangles])
    bvh = BVHTree.FromPolygons([tuple(p) for p in rest], [tuple(t) for t in tris])
    pco, _, _ = _posed_mesh(body)
    lm = face_landmarks_mpfb(body)
    ay = float(lm['ear'][1] + 0.02)                                            # vertical axis inside the head
    wb = _wsum(body, ('DEF-brow.T.L',)); sel = (wb > 0.25) & (rest[:, 0] > 0)
    P = rest[sel]; psi = np.arctan2(P[:, 0], -(P[:, 1] - ay))
    cz = np.polyfit(psi, P[:, 2], 2, w=wb[sel])
    pin = np.arctan2(0.011 if female else 0.0095, -(float(lm['inner'][1]) - ay)); pout = np.arctan2(float(lm['outer'][0]) + (0.016 if female else 0.019), -(float(lm['outer'][1]) - ay))
    nu, nv = 40, 9
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap'); lens = []
    for row, sx in ((0, 1.0), (1, -1.0)):
        grid = []
        for i in range(nu):
            u = i / (nu - 1); ps_ = pin + (pout - pin) * u
            zc = float(np.polyval(cz, ps_)) + 0.0015
            line = []
            for j in range(nv):
                vv = -1 + 2 * j / (nv - 1); z = zc + vv * hs
                d = V_((math.sin(ps_) * sx, -math.cos(ps_), 0.0))
                o = V_((0.0, ay, z)) + d * 0.3
                hit, nrm, ti, _ = bvh.ray_cast(o, -d, 0.35)
                if hit is None: hit, nrm, ti, _ = bvh.find_nearest(V_((0.0, ay, z)) + d * 0.09)
                A_, B_, C_ = (V_(rest[k]) for k in tris[ti])
                bc = np.array(_bary(hit, A_, B_, C_))
                Q = pco[tris[ti]]; pp = bc @ Q
                nn = np.cross(Q[1] - Q[0], Q[2] - Q[0]); nn /= max(np.linalg.norm(nn), 1e-12)
                if np.dot(nn, np.array(d)) < 0: nn = -nn                       # outwards
                line.append((pp + nn * 0.00045, u, (vv + 1) / 2))
            grid.append(line)
        cl = np.array([g[nv // 2][0] for g in grid]); lens.append(float(np.linalg.norm(np.diff(cl, axis=0), axis=1).sum() * 1000))
        verts = [[bm.verts.new(V_(p)) for p, _, _ in line] for line in grid]
        for i in range(nu - 1):
            for j in range(nv - 1):
                q = [verts[i][j], verts[i + 1][j], verts[i + 1][j + 1], verts[i][j + 1]]
                uvq = [grid[i][j][1:], grid[i + 1][j][1:], grid[i + 1][j + 1][1:], grid[i][j + 1][1:]]
                f = bm.faces.new(q)
                # face the outside: compare with the direction out of the head
                fc = f.calc_center_median(); out_d = V_((fc.x, fc.y - ay, 0)).normalized()
                if f.normal.dot(out_d) < 0: f.normal_flip()
                for lp in f.loops:
                    k = q.index(lp.vert); uu, vv_ = uvq[k]
                    lp[uvl].uv = (uu, row * 0.5 + vv_ * 0.5)
    mesh = bpy.data.meshes.new(name); bm.to_mesh(mesh); bm.free()
    for pl in mesh.polygons: pl.use_smooth = True
    ob = bpy.data.objects.new(name, mesh); bpy.context.scene.collection.objects.link(ob)
    im = brow_texture(name + '_tex', seed=seed, color=color, grey=grey, female=female, length_mm=tuple(lens), half_mm=half_mm)
    m = bpy.data.materials.new('BrowCard'); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; tx.interpolation = 'Linear'; tx.extension = 'CLIP'
    nt.links.new(tx.outputs['Color'], pr.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], pr.inputs['Alpha'])
    pr.inputs['Roughness'].default_value = 0.62; pr.inputs['Specular IOR Level'].default_value = 0.12
    m.blend_method = 'HASHED'; m['ry_keep'] = 1                                # the .glb exporter keeps its texture (alpha blend)
    mesh.materials.append(m)
    if rig is not None:
        ob.parent = rig; ob.parent_type = 'BONE'; ob.parent_bone = 'DEF-spine.006'
        bpy.context.view_layer.update(); ob.matrix_world = mathutils.Matrix.Identity(4)
    print('brow cards: %d verts, strip lengths %.0f / %.0f mm, grey share %.2f' % (len(mesh.vertices), lens[0], lens[1], grey))
    return ob

def _bary(p, a, b, c):
    v0, v1, v2 = b - a, c - a, p - a
    d00, d01, d11, d20, d21 = v0.dot(v0), v0.dot(v1), v1.dot(v1), v2.dot(v0), v2.dot(v1)
    den = d00 * d11 - d01 * d01
    if abs(den) < 1e-18: return (1.0, 0.0, 0.0)
    v = (d11 * d20 - d01 * d21) / den; w = (d00 * d21 - d01 * d20) / den
    return (1.0 - v - w, v, w)

def lash_card(body, rig, female=False, seed=13, name='lashes_glb'):
    """Upper eyelashes as a thin strip along each upper lid margin (the 'cm_lashes' group of eyebrows()), with drawn
    lashes in its alpha: for the .glb, which cannot carry the particle lashes of the renders.  Built on the posed body."""
    import numpy as np, bmesh
    if 'cm_lashes' not in body.vertex_groups: return None
    w = vg_weights(body, 'cm_lashes'); idx = np.nonzero(w > 0.99)[0]
    if len(idx) < 6: return None
    pco, _, _ = _posed_mesh(body); rest = np.array([v.co[:] for v in body.data.vertices])
    pb = rig.pose.bones.get('DEF-spine.006'); R = np.eye(3)
    if pb is not None:
        R = np.array((rig.matrix_world @ pb.matrix).to_3x3() @ (rig.matrix_world @ pb.bone.matrix_local).to_3x3().inverted())
    up_fwd = R @ np.array((0.0, -0.62, 0.78)); fwd = R @ np.array((0.0, -1.0, 0.0))
    L = 0.0075 if female else 0.0062
    bm = bmesh.new(); uvl = bm.loops.layers.uv.new('UVMap')
    for sgn in (1, -1):
        s_ = idx[np.sign(rest[idx, 0]) == sgn]
        if len(s_) < 3: continue
        s_ = s_[np.argsort(np.abs(rest[s_, 0]))]
        P = pco[s_] + fwd * 0.0004
        t = np.linspace(0, 1, len(P)); lens = L * (0.55 + 0.45 * np.sin(np.pi * np.clip(t * 0.9 + 0.1, 0, 1)))
        outw = R @ np.array((0.35 * sgn, 0.0, 0.0))                              # the outer lashes sweep out a little
        T = P + up_fwd * lens[:, None] + outw * (t ** 2)[:, None] * L
        vr = [bm.verts.new(p) for p in P]; vt = [bm.verts.new(p) for p in T]
        for i in range(len(P) - 1):
            f = bm.faces.new((vr[i], vr[i + 1], vt[i + 1], vt[i]))
            if f.normal.dot(mathutils.Vector(fwd)) > 0: f.normal_flip()      # face the viewer (-Y)
            for lp in f.loops:
                k = (vr + vt).index(lp.vert); j = k % len(P)
                lp[uvl].uv = (t[j], 0.0 if k < len(P) else 1.0)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    # the texture: lashes rising from the root (v = 0) and curling up, a little uneven
    rng = np.random.default_rng(seed); W, H = 512, 64; A = np.zeros((H, W))
    yy, xx = np.mgrid[0:H, 0:W] + 0.5
    for _ in range(150 if female else 120):
        u0 = rng.uniform(0.02, 0.98) * W; ln = rng.uniform(0.6, 1.0) * H * 0.95; lean = rng.normal(0.08, 0.06) * H
        s = np.linspace(0, 1, 10); px = u0 + lean * s ** 1.5; py = ln * s
        for a, b, c, d, wd in zip(px[:-1], py[:-1], px[1:], py[1:], np.linspace(1.6, 0.5, 9)):
            x0, x1 = int(max(0, min(a, c) - 3)), int(min(W, max(a, c) + 4)); y0, y1 = int(max(0, b - 3)), int(min(H, d + 4))
            X, Y = xx[y0:y1, x0:x1], yy[y0:y1, x0:x1]; ab = np.array((c - a, d - b))
            tt = np.clip(((X - a) * ab[0] + (Y - b) * ab[1]) / max(ab @ ab, 1e-9), 0, 1)
            dd = np.hypot(X - (a + ab[0] * tt), Y - (b + ab[1] * tt))
            A[y0:y1, x0:x1] = 1 - (1 - A[y0:y1, x0:x1]) * (1 - 0.95 * np.exp(-0.5 * (dd / (wd * 0.5)) ** 2))
    img = np.zeros((H, W, 4), np.float32); img[..., :3] = _srgb(np.array((0.010, 0.008, 0.007))); img[..., 3] = A
    im = bpy.data.images.new(name + '_tex', W, H, alpha=True); im.pixels.foreach_set(img.ravel()); im.alpha_mode = 'STRAIGHT'; im.pack()
    m = bpy.data.materials.new('LashCard'); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = im; tx.extension = 'CLIP'
    nt.links.new(tx.outputs['Color'], pr.inputs['Base Color']); nt.links.new(tx.outputs['Alpha'], pr.inputs['Alpha'])
    pr.inputs['Roughness'].default_value = 0.6; m['ry_keep'] = 1; m.blend_method = 'HASHED'
    me.materials.append(m)
    print('lash card: %d verts' % len(me.vertices))
    return ob


# ---------------------------------------------------------------- hair cards: the hair of the game file (.glb)
# The renders draw hair as strands (particle hair, Curves hair), which a .glb cannot carry and a game cannot draw.  The
# .glb gets what games use instead (char_build._hair_proxies):
#   * hair cards: narrow strips, each standing for a clump of strands, that follow the groom of the strands (k-means on
#     the strands' whole paths: a card is the mean path of its clump, as wide as the clump spreads), in two layers (a
#     dense inner one and a thinner outer one), with drawn hairs in an alpha-masked texture (glTF MASK): dark roots,
#     lighter tips, single white hairs for the grey share.  Round clumps (matted locks, braid locks) get crossed cards;
#     both sides of every card are drawn;
#   * close beards and stubble: shells over the skin (the beard area lifted by 0.5..3 mm) with a tiling texture of short
#     curly hairs, thinner further out and towards the edge of the beard;
#   * under all head hair an opaque cap in the hair colour with the same hairy texture, so no skin shows between cards.
# Vertex colours (COLOR_0, which glTF multiplies in) darken the inner layer and the roots (cheap ambient occlusion) and
# thin the hairs out at the edges (alpha).  Everything is built on the posed body; char_build skins it to the rig.
CARD_COLS = 8                 # texture atlas: 0-2 dense clumps, 3-4 medium, 5 a pointed lock, 6 sparse, 7 stray hairs
CARD_WHITE = (0.50, 0.48, 0.44)

def _hair_palette(color, grey=0.0):
    """(pigmented hair colour, white share).  A light grey plain colour (old people) is a mix of dark and white hairs."""
    import numpy as np
    c = np.array(color if color is not None else (0.022, 0.015, 0.011), float)[:3]
    if c.mean() > 0.06:
        dark = np.array((0.030, 0.024, 0.020)); wt = np.array(CARD_WHITE)
        return dark, float(max(grey, min(0.97, (c.mean() - dark.mean()) / (wt.mean() - dark.mean()))))
    return c, float(grey)

def _hair_colours(n, rng, dark, grey):
    """Per-hair linear colours (n,3): shade variation, a few redder hairs, white ones for the grey share."""
    import numpy as np
    shade = np.exp(rng.normal(0.0, 0.20, n))
    col = dark[None] * shade[:, None] * np.c_[np.exp(rng.normal(0, 0.06, n)), np.ones(n), np.exp(rng.normal(0, 0.06, n))]
    wh = rng.random(n) < grey
    col[wh] = np.array(CARD_WHITE)[None] * np.exp(rng.normal(0.0, 0.10, int(wh.sum())))[:, None]
    return col, wh

def _store_image(name, img, fill):
    """Straight-alpha RGBA float image (linear colour, alpha) -> packed sRGB Blender image; empty pixels get `fill`."""
    import numpy as np
    H, W = img.shape[:2]
    a = img[..., 3:4]; img[..., :3] = np.where(a > 1e-4, img[..., :3], fill[None, None, :])
    img[..., :3] = _srgb(img[..., :3])
    im = bpy.data.images.get(name)
    if im is not None: bpy.data.images.remove(im)
    im = bpy.data.images.new(name, W, H, alpha=True)
    im.pixels.foreach_set(img.astype(np.float32).ravel()); im.alpha_mode = 'STRAIGHT'; im.file_format = 'PNG'; im.pack()
    return im

def _splat(acc, X, Y, a, col, W, H, wrap=False, dys=(0,)):
    """Add soft dots (opacity a[0] (k,), gaussian radius a[1] (k,) px) of colour col (k,3) at pixel positions X, Y into
    acc = [log transmittance, colour sum (k,3), weight] (flat arrays of H*W): the pixels dx = -1..2 (and dys) round
    each point.  With wrap the image tiles."""
    import numpy as np
    for dx in (-1, 0, 1, 2):
        for dy in dys:
            px = np.floor(X).astype(np.int64) + dx; py = np.floor(Y).astype(np.int64) + dy
            d2 = (px + 0.5 - X) ** 2 + (py + 0.5 - Y) ** 2
            w = a[0] * np.exp(-0.5 * d2 / a[1] ** 2)
            if wrap: px %= W; py %= H
            ok = (w > 0.003) & (px >= 0) & (px < W) & (py >= 0) & (py < H)
            idx = py[ok] * W + px[ok]; ww = np.minimum(w[ok], 0.985)
            acc[0] += np.bincount(idx, np.log1p(-ww), W * H)
            acc[2] += np.bincount(idx, ww, W * H)
            for k in range(3): acc[1][:, k] += np.bincount(idx, ww * col[ok, k], W * H)

def hair_card_texture(name, color=None, grey=0.0, seed=21, W=1024, H=512):
    """Atlas of hair clumps for hair cards, drawn hair by hair: CARD_COLS columns (u), each a clump from the root
    (v = 0) to the tip (v = 1): dense clumps, medium ones, a pointed lock, sparse ones and stray hairs.  Hairs start
    near the root, end at different lengths (thin, uneven tips), wave a little and gather into a few sub-clumps towards
    the tip; roots darker, tips lighter and a little warmer (sun); a share `grey` of the hairs is white.  RGBA, colour
    stored sRGB, alpha = hair coverage (glTF alphaMode MASK at 0.5)."""
    import numpy as np
    rng = np.random.default_rng(seed)
    dark, g = _hair_palette(color, grey)
    cw = W // CARD_COLS
    # (hairs, root spread, gather to the sub-clumps, shortest hair, width px)
    spec = [(230, 0.36, 0.25, 0.72, 2.6), (230, 0.34, 0.35, 0.70, 2.6), (210, 0.32, 0.45, 0.66, 2.5),
            (150, 0.34, 0.40, 0.60, 2.4), (150, 0.36, 0.55, 0.55, 2.4), (150, 0.26, 0.80, 0.62, 2.4),
            (75, 0.40, 0.25, 0.45, 2.2), (34, 0.44, 0.15, 0.35, 2.0)]
    acc = [np.zeros(W * H), np.zeros((W * H, 3)), np.zeros(W * H)]
    Hs = np.arange(H) + 0.5; t = Hs / H
    for ci, (n, sp, cl, lmin, wd) in enumerate(spec):
        x_lo, x_hi = ci * cw + 2.0, (ci + 1) * cw - 3.0; xc = (x_lo + x_hi) / 2; half = (x_hi - x_lo) / 2
        nk = int(rng.integers(3, 6)); cc = xc + rng.uniform(-0.5, 0.5, nk) * half
        z_ = rng.normal(0, sp, n * 3); z_ = z_[np.abs(z_) < 0.95][:n]                # a truncated normal: no hairs piled at the edges
        if len(z_) < n: z_ = np.r_[z_, rng.uniform(-0.9, 0.9, n - len(z_))]
        xr = xc + z_ * half
        ck = np.argmin(np.abs(xr[:, None] - cc[None]), 1)
        t0 = np.abs(rng.normal(0, 0.05, n)) + 0.12 * (rng.random(n) < 0.3) * rng.random(n); t1 = 1.0 - (1.0 - lmin) * rng.random(n) ** 1.6
        amp = rng.uniform(0.3, 2.2, n) * (1 + 1.5 * (ci == 7)); fq = rng.uniform(0.4, 2.2, n); ph = rng.uniform(0, 6.283, n)
        gat = cl * rng.uniform(0.5, 1.0, n)
        col, wh = _hair_colours(n, rng, dark, g)
        T = t[None, :]; u = np.clip((T - t0[:, None]) / np.maximum(t1 - t0, 1e-3)[:, None], 0, 1)
        X = xr[:, None] + (cc[ck] - xr)[:, None] * gat[:, None] * _ss(0.1, 1.0, T) + amp[:, None] * np.sin(6.283 * fq[:, None] * T + ph[:, None])
        X = np.clip(X, x_lo, x_hi)
        inside = (T >= t0[:, None]) & (T <= t1[:, None])
        wpx = wd * rng.uniform(0.8, 1.2, n)[:, None] * (1 - 0.65 * _ss(0.55, 1.0, u))
        op = rng.uniform(0.55, 1.0, n)[:, None] * _ss(0.0, 0.10, u) * inside        # uneven opacity: cut by the mask, hairs drop out one by one
        rt = np.where(wh[:, None], 0.80 + 0.20 * _ss(0.0, 0.3, T), 0.50 + 0.50 * _ss(0.0, 0.35, T)) * (1 + 0.30 * _ss(0.5, 1.0, T) * ~wh[:, None])
        C = col[:, None, :] * rt[..., None]
        C[..., 0] *= 1 + 0.10 * _ss(0.5, 1.0, T) * ~wh[:, None]; C[..., 2] *= 1 - 0.10 * _ss(0.5, 1.0, T) * ~wh[:, None]
        Y = np.broadcast_to(Hs[None, :], X.shape)
        _splat(acc, X.ravel(), Y.ravel(), (op.ravel(), np.maximum(0.45, wpx.ravel() * 0.42)), C.reshape(-1, 3), W, H)
    A = 1 - np.exp(acc[0]); Cm = acc[1] / np.maximum(acc[2], 1e-9)[:, None]
    img = np.concatenate([Cm, A[:, None]], 1).reshape(H, W, 4)
    fill = (Cm * A[:, None]).sum(0) / max(A.sum(), 1e-9)
    im = _store_image(name, img, fill)
    print('hair card texture %s: %dx%d, white share %.2f, cover %.2f' % (name, W, H, g, float(A.mean())))
    return im

def hair_fuzz_texture(name, color=None, grey=0.0, seed=23, S=512, clumps=300, per=(6, 13), length=(40, 150), curl=1.0, spread=4.5):
    """Tiling texture of short curly hair (close beards, short curly hair, the hair cap): `clumps` small locks per tile,
    each a curling path (radius and length random) followed by a few hairs side by side that gather towards its end,
    wrapped round the tile edges; darker roots, lighter tips, white hairs for the grey share.  RGBA like
    hair_card_texture."""
    import numpy as np
    rng = np.random.default_rng(seed)
    dark, g = _hair_palette(color, grey)
    K = int(length[1]); s = np.arange(K, dtype=float)
    Lc = rng.uniform(*length, clumps); th0 = rng.uniform(0, 2 * np.pi, clumps)
    kc = rng.choice((-1, 1), clumps) * rng.uniform(0.5, 1.5, clumps) * curl / rng.uniform(30, 85, clumps)   # 1 / curl radius (px)
    th = th0[:, None] + kc[:, None] * s[None]
    CX = rng.uniform(0, S, clumps)[:, None] + np.cumsum(np.cos(th), 1); CY = rng.uniform(0, S, clumps)[:, None] + np.cumsum(np.sin(th), 1)
    NX, NY = -np.sin(th), np.cos(th)
    hx, hy, hop, hcol = [], [], [], []
    for c in range(clumps):
        nh = int(rng.integers(*per)); off = rng.normal(0, spread, nh); Lh = Lc[c] * rng.uniform(0.55, 1.0, nh)
        col, wh = _hair_colours(nh, rng, dark, g)
        u = s[None] / Lh[:, None]; inside = u <= 1.0
        gat = off[:, None] * (1 - 0.6 * np.clip(s[None] / Lc[c], 0, 1)) + rng.normal(0, 0.4, (nh, K)).cumsum(1) * 0.08
        hx.append(CX[c][None] + NX[c][None] * gat); hy.append(CY[c][None] + NY[c][None] * gat)
        hop.append(rng.uniform(0.5, 1.0, nh)[:, None] * inside * _ss(0.0, 0.12, u))
        rt = np.where(wh[:, None], 0.85 + 0.15 * u, 0.50 + 0.65 * np.clip(u, 0, 1))
        hcol.append(col[:, None, :] * rt[..., None])
    X = np.concatenate(hx); Y = np.concatenate(hy); OP = np.concatenate(hop); C = np.concatenate(hcol)
    acc = [np.zeros(S * S), np.zeros((S * S, 3)), np.zeros(S * S)]
    _splat(acc, X.ravel(), Y.ravel(), (OP.ravel(), np.full(OP.size, 0.8)), C.reshape(-1, 3), S, S, wrap=True, dys=(-1, 0, 1, 2))
    A = 1 - np.exp(acc[0]); Cm = acc[1] / np.maximum(acc[2], 1e-9)[:, None]
    img = np.concatenate([Cm, A[:, None]], 1).reshape(S, S, 4)
    fill = (Cm * A[:, None]).sum(0) / max(A.sum(), 1e-9)
    im = _store_image(name, img, fill * 0.6)
    print('hair fuzz texture %s: %d locks, white share %.2f, cover %.2f' % (name, clumps, g, float(A.mean())))
    return im

def hair_edge_image(name, img):
    """The fuzz texture for a cap that is solid inside and breaks up into the hairs at its edge: alpha 0.6 where the
    texture has no hair, 1 on the hairs; with the cap's vertex alpha going from 1 inside to 0.45 at the edge, the mask
    (alpha > 0.5) keeps all of it inside and only the drawn hairs at the hairline."""
    import numpy as np
    W, H = img.size; px = np.zeros(W * H * 4, np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
    px[:, 3] = np.clip(0.45 * px[:, 3] + 0.6, 0, 1)
    im = bpy.data.images.get(name)
    if im is not None: bpy.data.images.remove(im)
    im = bpy.data.images.new(name, W, H, alpha=True)
    im.pixels.foreach_set(px.ravel()); im.alpha_mode = 'STRAIGHT'; im.file_format = 'PNG'; im.pack()
    return im

def hair_card_material(name, img, cutoff=0.5, rough=0.5, opaque=False, repeat=False, color=(0.02, 0.015, 0.012)):
    """Material of hair cards / shells / caps for the .glb: texture colour x vertex colour 'Col' as base colour, texture
    alpha x vertex alpha cut at `cutoff` (the glTF exporter writes alphaMode MASK); `opaque`: no alpha (the cap)."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Col'
    if img is None:                                   # a plain colour (x vertex colour): `color`
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
        mx.inputs[6].default_value = (*color, 1.0); nt.links.new(vc.outputs['Color'], mx.inputs[7]); nt.links.new(mx.outputs[2], pr.inputs['Base Color'])
        pr.inputs['Roughness'].default_value = rough; pr.inputs['Specular IOR Level'].default_value = 0.15
        m.use_backface_culling = False; m['ry_keep'] = 1; m['ry_hair'] = 'cap'; m['cm_color'] = tuple(color)
        return m
    tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; tx.interpolation = 'Linear'; tx.extension = 'REPEAT' if repeat else 'EXTEND'
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs['Factor'].default_value = 1.0
    nt.links.new(tx.outputs['Color'], mx.inputs[6]); nt.links.new(vc.outputs['Color'], mx.inputs[7]); nt.links.new(mx.outputs[2], pr.inputs['Base Color'])
    if not opaque:
        mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'
        nt.links.new(tx.outputs['Alpha'], mu.inputs[0]); nt.links.new(vc.outputs['Alpha'], mu.inputs[1])
        gt = nt.nodes.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = cutoff
        nt.links.new(mu.outputs[0], gt.inputs[0]); nt.links.new(gt.outputs[0], pr.inputs['Alpha'])
        m.blend_method = 'CLIP'
    pr.inputs['Roughness'].default_value = rough; pr.inputs['Specular IOR Level'].default_value = 0.12
    m.use_backface_culling = False; m['ry_keep'] = 1; m['ry_hair'] = 'cards' if not opaque else 'cap'
    return m

def _mesh_object(name, V, F, UV, COL, NRM=None, mats=()):
    """Mesh object from vertices (n,3), faces (list of index tuples), per-vertex uv (n,2), colour (n,4) and, if given,
    custom vertex normals (n,3)."""
    import numpy as np
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V], [], [tuple(f) for f in F])
    lv = np.zeros(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', lv)
    uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.asarray(UV, np.float32)[lv].ravel())
    ca = me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT'); ca.data.foreach_set('color', np.clip(np.asarray(COL, np.float32), 0, 1).ravel())
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if NRM is not None:
        N = np.asarray(NRM, float); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
        me.normals_split_custom_set_from_vertices([tuple(x) for x in N])
    for m in mats: me.materials.append(m)
    me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

def resample_strands(strands, m):
    """List of (k_i,3) polylines -> (n, m, 3) points evenly spaced along each, and the lengths (n,)."""
    import numpy as np
    n = len(strands); out = np.zeros((n, m, 3)); lens = np.zeros(n)
    sizes = np.array([len(s) for s in strands]); f = np.linspace(0, 1, m)
    for k in np.unique(sizes):
        idx = np.nonzero(sizes == k)[0]
        P = np.stack([strands[i] for i in idx]).astype(float)
        if k < 2: out[idx] = P[:, :1]; continue
        d = np.linalg.norm(np.diff(P, axis=1), axis=2); s = np.c_[np.zeros(len(idx)), np.cumsum(d, 1)]; Lt = s[:, -1]
        sn = s / np.maximum(Lt, 1e-12)[:, None]
        for j, fj in enumerate(f):
            i1 = np.clip((sn < fj).sum(1), 1, k - 1); i0 = i1 - 1
            r = np.arange(len(idx)); a = sn[r, i0]; b = sn[r, i1]
            w = np.clip((fj - a) / np.maximum(b - a, 1e-12), 0, 1)[:, None]
            out[idx, j] = P[r, i0] * (1 - w) + P[r, i1] * w
        lens[idx] = Lt
    return out, lens

def _kmeans(X, k, rng, it=12):
    import numpy as np
    X = X.astype(np.float32); n = len(X); k = max(1, min(k, n))
    C = X[rng.choice(n, k, replace=False)].copy(); x2 = (X * X).sum(1)
    lab = np.zeros(n, np.int64)
    for _ in range(it):
        lab = np.empty(n, np.int64)
        for a in range(0, n, 8000):
            d = x2[a:a + 8000, None] - 2 * X[a:a + 8000] @ C.T + (C * C).sum(1)[None]; lab[a:a + 8000] = d.argmin(1)
        cnt = np.bincount(lab, minlength=k)
        for j in range(X.shape[1]): C[:, j] = np.bincount(lab, X[:, j], k) / np.maximum(cnt, 1)
        e = np.nonzero(cnt == 0)[0]
        if len(e): C[e] = X[rng.choice(n, len(e), replace=False)]
    return lab

class BodySurface:
    """Nearest point / outward normal on the posed body (for pushing cards out of the skin and for their normals)."""
    def __init__(self, body):
        import numpy as np
        self.co, self.tris, self.bvh = _posed_mesh(body)
    def nearest(self, P):
        import numpy as np
        V_ = mathutils.Vector; Q = np.asarray(P, float).reshape(-1, 3)
        loc = np.zeros_like(Q); nor = np.zeros_like(Q); nor[:, 2] = 1.0
        for i, p in enumerate(Q):
            l, nv, _, _ = self.bvh.find_nearest(V_(p), 0.6)
            if l is not None: loc[i] = l[:]; nor[i] = nv[:]
            else: loc[i] = p
        return loc.reshape(np.shape(P)), nor.reshape(np.shape(P))
    def push_out(self, P, off):
        """Points closer than off to the skin (or under it) moved out along the skin normal; returns (points, normals)."""
        import numpy as np
        Q = np.asarray(P, float).reshape(-1, 3).copy(); offs = np.broadcast_to(np.asarray(off, float), np.shape(P)[:-1]).reshape(-1)
        loc, nor = self.nearest(Q); s = ((Q - loc) * nor).sum(1)
        m = s < offs; Q[m] += nor[m] * (offs[m] - s[m])[:, None]
        return Q.reshape(np.shape(P)), nor.reshape(np.shape(P))

def strand_cards(name, S, surf, n_cards, rng, mat, mode='flat', layers=2, across=3, wk=1.3, wmin=0.004, wmax=0.03,
                 off=0.0012, lift=0.002, outer=0.45, ao=0.62, root_w=2.0, bulge=0.12, max_strands=14000, flatten=0.0, reach=1.0, root_a=1.0, root_narrow=0.0,
                 labels=None, widths=None, tip_narrow=0.35):
    """Hair cards from strands S (n, m, 3) (posed world space, root first): the strands are grouped into n_cards
    clumps by their whole paths (k-means), each clump becomes a strip along its mean path, as wide as the clump spreads
    across (x wk, within wmin..wmax), lying across the skin's outward normal (mode 'flat': combed hair, beards), or two
    crossed strips where a clump is round (mode 'auto': matted locks, braids).  A share `outer` of the cards is doubled
    by a thinner outer layer lifted by `lift`.  UV: an atlas column of hair_card_texture (dense ones inside, sparse ones
    outside), root at v = 0.  Returns the mesh object (or None) and its triangle count."""
    import numpy as np
    n, m, _ = S.shape
    if n == 0: return None, 0
    if n > max_strands: S = S[rng.choice(n, max_strands, replace=False)]; n = max_strands
    if flatten > 0:                       # short hair standing off the scalp: laid down along it (the hair's volume
        _, Nr = surf.nearest(S[:, 0])     # comes from the layers instead), keeping the strand's direction over the skin
        D = S - S[:, :1]; h = (D * Nr[:, None]).sum(2)
        S = S - Nr[:, None] * (h * flatten)[..., None]
        L1 = np.linalg.norm(np.diff(S, axis=1), axis=2).sum(1); L0 = np.linalg.norm(np.diff(D + S[:, :1], axis=1), axis=2).sum(1)
        S = S[:, :1] + (S - S[:, :1]) * np.clip(L0 / np.maximum(L1, 1e-9), 1.0, 1.6)[:, None, None]
    if labels is None:
        X = S.reshape(n, -1).copy(); X[:, :3] *= root_w
        lab = _kmeans(X, n_cards, rng)
    else: lab = np.asarray(labels)
    V, F, UV, COL, NRM = [], [], [], [], []
    cw = 1.0 / CARD_COLS; mg = 0.004
    def strip(C, Wd, w, Nn, col, tone, alpha=1.0, flip=False, ac=across, bl=bulge):
        base = len(V); mm = len(C)
        for j in range(mm):
            for a in range(ac):
                s_ = a / (ac - 1) - 0.5
                s_ *= 1 - root_narrow * (1 - _ss(0.0, 0.35, j / (mm - 1)))            # narrower at the root: no flat top edge
                p = C[j] + Wd[j] * w[j] * s_ + Nn[j] * w[j] * bl * (1 - 4 * s_ * s_) * (ac > 2)
                V.append(p); NRM.append(Nn[j])
                uu = (s_ + 0.5) if not flip else (0.5 - s_)
                UV.append((col * cw + mg + uu * (cw - 2 * mg), j / (mm - 1)))
                v = j / (mm - 1); COL.append((*([tone * (0.72 + 0.28 * _ss(0.0, 0.35, v))] * 3), alpha * (root_a + (1 - root_a) * _ss(0.0, 0.45, v))))
        for j in range(mm - 1):
            for a in range(ac - 1):
                i0 = base + j * ac + a
                F.append((i0, i0 + 1, i0 + ac + 1, i0 + ac))
    ntri = 0
    for c in range(lab.max() + 1):
        idx = np.nonzero(lab == c)[0]
        if not len(idx): continue
        Sc = S[idx]; C = Sc.mean(0)
        if np.linalg.norm(C[-1] - C[0]) < 0.002: continue
        T = np.gradient(C, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
        _, Nn = surf.nearest(C)
        Nn = Nn - T * (Nn * T).sum(1)[:, None]; Nn /= np.maximum(np.linalg.norm(Nn, axis=1), 1e-9)[:, None]
        Wd = np.cross(T, Nn); Wd /= np.maximum(np.linalg.norm(Wd, axis=1), 1e-9)[:, None]
        O = Sc - C[None]
        sw = np.sqrt(((O * Wd[None]).sum(2) ** 2).mean(0)); sn_ = np.sqrt(((O * Nn[None]).sum(2) ** 2).mean(0))
        w = np.clip(3.46 * sw * wk, wmin, wmax) if len(idx) > 1 else np.full(m, wmin * 1.5)
        if widths is not None: w = np.full(m, float(np.mean(widths[idx]))) * (1 - 0.45 * _ss(0.6, 1.0, np.linspace(0, 1, m)))
        w = np.convolve(np.r_[w[0], w, w[-1]], [0.25, 0.5, 0.25], 'valid') * (1 - tip_narrow * _ss(0.55, 1.0, np.linspace(0, 1, m)))
        round_ = mode == 'auto' and len(idx) > 2 and np.median(sn_) > 0.55 * np.median(sw)
        tint = float(np.exp(rng.normal(0, 0.08)))
        if reach > 0 and len(idx) > 2:          # the card starts where the clump's first roots are, not at their mean
            r0 = (Sc[:, 0] - C[0]) @ T[0]; sh = min(0.0, float(np.percentile(r0, 12))) * reach
            C = C + T[0][None] * (sh * (1 - _ss(0.0, 0.5, np.linspace(0, 1, m))))[:, None]
        C0, _ = surf.push_out(C, off)
        col = int(rng.integers(0, 3)) if not round_ else int(rng.choice((0, 1, 2, 5)))
        if round_:
            wr = np.maximum(w, np.clip(3.46 * sn_ * wk, wmin, wmax))
            strip(C0, Wd, wr, Nn, col, ao * 1.15 * tint, ac=2)
            strip(C0, Nn, wr, Wd, int(rng.choice((0, 1, 5))), ao * 1.15 * tint, ac=2, flip=True)
            ntri += 4 * (m - 1)
        else:
            strip(C0, Wd, w, Nn, col, ao * tint, flip=bool(rng.random() < 0.5))
            ntri += 2 * (m - 1) * (across - 1)
        for L in range(1, layers):
            if rng.random() > outer: continue
            sh = rng.normal(0, 0.25) * w
            C1 = C0 + Wd * sh[:, None] + Nn * (lift * L * _ss(0.0, 0.25, np.linspace(0, 1, m)))[:, None]
            C1, _ = surf.push_out(C1, off + lift * L * 0.5)
            strip(C1, Wd, w * rng.uniform(0.7, 0.95), Nn, int(rng.choice((3, 4, 6, 6, 7))), min(1.0, (ao + (1 - ao) * L / max(layers - 1, 1)) * tint), flip=bool(rng.random() < 0.5))
            ntri += 2 * (m - 1) * (across - 1)
    if not F: return None, 0
    V = np.array(V); V, _ = surf.push_out(V, off * 0.6)
    ob = _mesh_object(name, V, F, UV, COL, NRM, (mat,))
    print('hair cards %s: %d strands -> %d clumps, %d triangles' % (name, n, lab.max() + 1, ntri))
    return ob, ntri

def hair_shells(name, body, w, mat, offsets=(0.0006,), density=(1.0,), lo=0.25, tile=0.012, seed=3, cap_mat=None, cap_off=None, cap_lo=0.5,
                lenw=None, cap_fade=False):
    """Shells over the area of vertex weights w on the posed body: copies of its skin lifted by each offset, UV = the
    body's UV map scaled so one texture tile covers `tile` metres (different shift per shell, so their hairs do not
    line up); vertex alpha = density of the shell x the weight (hairs thin out to the edge, cut by the mask); the shells
    come down to the skin towards the edge and, with per-vertex lengths lenw (0..1), where the hair is shorter.  With
    cap_mat also an opaque cap (weights >= cap_lo) at cap_off under them; cap_fade: the cap reaches further out and
    its vertex alpha falls towards that edge (for a cap material of hair_edge_image: a hairline of hairs, not of faces).  Returns [(object, triangles)]."""
    import bmesh, numpy as np
    rng = np.random.default_rng(seed)
    co, _, _ = _posed_mesh(body)
    out = []
    jobs = [(o_, d_, False) for o_, d_ in zip(offsets, density)]
    if cap_mat is not None: jobs.insert(0, (cap_off if cap_off is not None else 0.0005, 1.0, True))
    for k, (o_, d_, cap) in enumerate(jobs):
        bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
        wl = bm.verts.layers.float.new('ry_w')
        for v in bm.verts: v.co = co[v.index]; v[wl] = w[v.index]
        thr = (cap_lo * 0.55 if cap_fade else cap_lo) if cap else lo
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if sum(w[v.index] for v in f.verts) / len(f.verts) < thr], context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        if not bm.faces: bm.free(); continue
        bm.normal_update()
        for v in bm.verts:                     # thinner towards the edge, and where the hair is shorter (lenw)
            k_ = 1.0 if cap else (lenw[v.index] if lenw is not None else 1.0) * (0.3 + 0.7 * _ss(lo, lo + 0.45, w[v.index]))
            v.co += v.normal * max(0.0004, o_ * k_)
        uvl = bm.loops.layers.uv.active
        if uvl is not None:
            r = []                                   # metres per uv unit along the edges of each face (median: no seams)
            for f in bm.faces:
                L_ = list(f.loops)
                for a_, b_ in zip(L_, L_[1:] + L_[:1]):
                    du = (a_[uvl].uv - b_[uvl].uv).length
                    if du > 1e-9: r.append((a_.vert.co - b_.vert.co).length / du)
            sc = float(np.median(r)) / tile if r else 1.0
            sh = mathutils.Vector(rng.uniform(0, 1, 2)); ang = rng.uniform(0, 2 * math.pi); R = mathutils.Matrix.Rotation(ang, 2)
            for f in bm.faces:
                for l in f.loops: l[uvl].uv = R @ (l[uvl].uv * sc) + sh
        cl = bm.verts.layers.color.new('Col')
        for v in bm.verts:
            a = (0.45 + 0.55 * _ss(cap_lo * 0.55, cap_lo + 0.1, v[wl]) if cap_fade else 1.0) if cap else d_ * _ss(lo * 0.5, min(1.0, lo + 0.35), v[wl])
            t = 0.75 if cap else 0.8 + 0.2 * k / max(len(jobs) - 1, 1)
            v[cl] = (t, t, t, a)
        me = bpy.data.meshes.new(name + ('_cap' if cap else '_%d' % k)); bm.to_mesh(me); bm.free()
        for f in me.polygons: f.use_smooth = True
        if me.uv_layers: me.uv_layers[0].name = 'UVMap'
        for u in list(me.uv_layers)[1:]: me.uv_layers.remove(u)
        for nm_ in [a_.name for a_ in me.attributes if a_.name == 'ry_w' or (a_.name not in ('Col', 'position', 'sharp_face', 'material_index')
                    and not a_.name.startswith('.') and a_.domain in ('POINT', 'CORNER', 'FACE') and a_.name not in me.uv_layers)]:
            try: me.attributes.remove(me.attributes[nm_])     # the body's own colour / zone layers: not wanted in the .glb
            except RuntimeError: pass
        me.materials.append(cap_mat if cap else mat)
        ob = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(ob)
        nt = sum(len(p.vertices) - 2 for p in me.polygons)
        out.append((ob, nt))
    print('hair shells %s: %s' % (name, ', '.join('%s %d tris' % (o.name, t) for o, t in out)))
    return out

def braid_cards(name, braid, M, mat, rng, sides=6, step=0.006, cols=(0, 1, 2)):
    """A three-strand plait for the .glb from the centre line long_hair stored (ry_braid; M: that object's world
    matrix): the three locks of _braid_strands as tubes of hair texture (an atlas column wrapped once round each lock,
    root to tip along it), crossing over and under each other along the plait, opening into the tassel at the end.
    Returns (object, triangles)."""
    import numpy as np
    Mx = np.array(M); R3 = Mx[:3, :3]; k_ = float(np.cbrt(abs(np.linalg.det(R3))))
    C = np.array(braid['C']).reshape(-1, 3) @ R3.T + Mx[:3, 3]
    Lt = np.array(braid['Lt']).reshape(-1, 3) @ R3.T / k_; Dp = np.array(braid['Dp']).reshape(-1, 3) @ R3.T / k_
    width = np.array(braid['width']) * k_; pitch = braid['pitch'] * k_; tassel = braid['tassel'] * k_
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; Lb = s[-1]
    ns = max(8, int(Lb / step)); sq = np.linspace(0, Lb, ns)
    Ci = np.c_[[np.interp(sq, s, C[:, j]) for j in range(3)]].T
    Li = np.c_[[np.interp(sq, s, Lt[:, j]) for j in range(3)]].T; Di = np.c_[[np.interp(sq, s, Dp[:, j]) for j in range(3)]].T
    wi = np.interp(sq, s, width)
    tas = _ss(Lb - tassel, Lb - tassel * 0.3, sq)
    V, F, UV, COL, NRM = [], [], [], [], []
    cw = 1.0 / CARD_COLS; mg = 0.004
    for i in range(3):
        th = 2 * np.pi * sq / pitch + 2 * np.pi * i / 3
        lat = (wi * 0.36) * np.sin(th) * (1 - tas); dep = (wi * 0.15) * np.sin(2 * th) * (1 - tas)
        Si = Ci + Li * lat[:, None] + Di * dep[:, None]
        rs = wi * 0.30 * (1 + 0.7 * tas)
        T = np.gradient(Si, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1), 1e-9)[:, None]
        A = Li - T * (Li * T).sum(1)[:, None]; A /= np.maximum(np.linalg.norm(A, axis=1), 1e-9)[:, None]; B = np.cross(T, A)
        col = int(cols[i % len(cols)]); base = len(V); tone = float(np.exp(rng.normal(0, 0.06)))
        for j in range(ns):
            for k in range(sides + 1):
                a = 2 * np.pi * k / sides; d = A[j] * np.cos(a) + B[j] * np.sin(a) * 0.8
                V.append(Si[j] + d * rs[j]); NRM.append(d)
                uu = 1 - abs(1 - 2 * k / sides)                       # 0 -> 1 -> 0 round the lock: the sparse column edges at the sides
                UV.append((col * cw + mg + uu * (cw - 2 * mg), 0.08 + 0.92 * sq[j] / Lb))
                v = sq[j] / Lb; COL.append((tone * (0.85 + 0.15 * np.cos(a - np.pi / 2) ** 2),) * 3 + (1.0,))
        for j in range(ns - 1):
            for k in range(sides):
                i0 = base + j * (sides + 1) + k
                F.append((i0, i0 + sides + 1, i0 + sides + 2, i0 + 1))
    ob = _mesh_object(name, np.array(V), F, UV, COL, NRM, (mat,))
    nt = 2 * len(F)
    print('braid cards %s: plait %.2f m, %d triangles' % (name, Lb, nt))
    return ob, nt
