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
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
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
    bpy.context.view_layer.update(); ob.matrix_world = body.matrix_world.copy()
    return ob
