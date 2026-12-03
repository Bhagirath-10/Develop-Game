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
