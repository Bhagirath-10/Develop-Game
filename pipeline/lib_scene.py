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

def fix_eyes_mpfb(iris=(0.075, 0.032, 0.012), iris2=(0.028, 0.012, 0.005), white=(0.62, 0.58, 0.54)):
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

def scalp_group_mpfb(body, rig, name='hair_Caucasian'):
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
    side_line = ez - 0.005                                              # sideburns reach about mid-ear
    t = _ss(ey - 0.055, ey - 0.030, y)                                  # 0 in front of the temple, 1 at the ear
    line = front_line * (1 - t) + side_line * t
    over_ear = (y > ey - 0.032) & (y < ey + 0.028)
    line = np.where(over_ear, np.maximum(line, ez + 0.040 - 0.040 * _ss(ey + 0.005, ey + 0.028, y)), line)
    back = _ss(ey + 0.010, ey + 0.045, y)
    line = line * (1 - back) + (lz - 0.005) * back                      # nape at the back
    w = _ss(line - 0.002, line + 0.010, z) * _ss(0.2, 0.6, head) * (1 - _ss(0.15, 0.4, face)) * (1 - _ss(0.1, 0.3, ears))
    w *= (1 - _ss(0.08, 0.15, ax + 0.06 * (y < ey - 0.02)))           # nothing on the cheek side of the face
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

def eyebrows(body, color=None, count=420, thin=1.0):
    """Short dark particle eyebrows on the brow ridge (from DEF-brow.T.* weights), and upper eyelashes."""
    import numpy as np, bmesh
    co = np.array([v.co[:] for v in body.data.vertices]); x, z = co[:, 0], co[:, 2]
    m = hair_mat('Brows', melanin=0.95, red=0.25, rough=0.4, color=color)
    out = []
    for s, sx in (('L', 1), ('R', -1)):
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

def _jasmine(points, dirs, name, rng, size=0.0042, col=(0.80, 0.78, 0.66)):
    """A string of jasmine buds (a gajra): small white elongated buds at the given points, pointing along dirs."""
    import numpy as np, bmesh
    bm = bmesh.new()
    for p, d in zip(points, dirs):
        d = np.asarray(d, float); d /= max(np.linalg.norm(d), 1e-9)
        s = size * rng.uniform(0.8, 1.15)
        g = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1.0)
        q = mathutils.Vector((0, 0, 1)).rotation_difference(mathutils.Vector(d))
        M = mathutils.Matrix.Translation(mathutils.Vector(p)) @ q.to_matrix().to_4x4() @ mathutils.Matrix.Diagonal((s * 0.55, s * 0.55, s, 1))
        bmesh.ops.transform(bm, matrix=M, verts=g['verts'])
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
    obs = []; strands = []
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
            obs.append(_jasmine(pts + pts2, dirs + dirs, 'gajra', rng))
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
        strands += _braid_strands(C, Lt, Dp, width, rng, per=1500)
        # cord ties: one at the top of the braid, one above the tassel
        for sv, rr_ in ((0.02, 0.0105), (Lr - 0.075, 0.0085)):
            i = int(np.searchsorted(s, sv)); i = min(i, len(C) - 1)
            ring = [C[i] + (Lt[i] * math.cos(a) + Dp[i] * math.sin(a)) * rr_ for a in np.linspace(0, 2 * np.pi, 16, endpoint=False)]
            obs.append(_tie(ring, 0.0016, 'braid_tie', col=(0.40, 0.05, 0.02) if not flowers else (0.55, 0.36, 0.06)))
        if flowers:                                   # jasmine wound round the top of the braid and round the gathered hair
            pts, dirs = [], []
            for j in range(64):
                f = j / 63; sv = 0.03 + f * 0.10; i = min(int(np.searchsorted(s, sv)), len(C) - 1)
                a = f * 2 * np.pi * 3.2
                pts.append(C[i] + (Lt[i] * math.cos(a) + Dp[i] * math.sin(a)) * (width[i] * 0.55 + 0.003))
                dirs.append(Tn[i] + rng.normal(0, 0.3, 3))
            obs.append(_jasmine(pts, dirs, 'gajra', rng))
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
    strands = []
    # fine hair combed up from the hairline to the knot: the scalp never shows between the locks
    _, Pf = _scalp_paths(body, rig, co, tris, bvh, hf, tgt_ring, 16000, 9, rng, vol=0.004, part=False, w=w)
    strands += list(Pf + rng.normal(0, 0.0008, Pf.shape) * np.linspace(0, 1, Pf.shape[1])[None, :, None])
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
        strands += _lock_hairs(Cl, rng, per=34, r=rng.uniform(0.004, 0.0065), frizz=0.0016)
    # locks wound across the top close the knot in a rounded crown
    for j in range(26):
        ph0 = rng.uniform(0, 2 * np.pi); m = 26; t = np.linspace(0, 1, m)
        ph = ph0 + 2 * np.pi * rng.uniform(0.6, 1.0) * t; rr = rt0 * (1.0 - 0.85 * t) * rng.uniform(0.8, 1.05)
        h = Hk * (0.88 + 0.12 * np.sin(np.pi * 0.5 * t)) + 0.006 * np.cos(np.pi * t)
        strands += _lock_hairs(Kc + np.c_[np.cos(ph) * rr, np.sin(ph) * rr, h], rng, per=34, r=0.0045)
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
            strands += _lock_hairs(_smooth_line(np.r_[Ph[i], Hh[i, 1:]], 2), rng, per=40, r=rng.uniform(0.0035, 0.005))
    mat = hair_mat_grey('Jata', melanin=0.93, red=0.35, rough=0.5, ash=0.6)
    grey = min(grey, 0.78)                                   # matted, dusty locks keep some dark hair
    hair = _curves_object(name, strands, mat, rig, body, r_root=0.00013, r_tip=0.00008, grey=grey, rng=rng)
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
