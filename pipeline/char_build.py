"""Builds one character of game/characters/roster.json, from nothing to a finished, dressed 3D character:
   body (CharMorph, MB-Lab models) -> skin -> clothes, jewellery, weapons (wardrobe.py) -> hair -> portrait + full-body renders,
   a .blend file and a .glb file (body and clothes; hair strands do not export to .glb).

   python pipeline/char_build.py <character id>         (Blender as a Python module: pip install -r requirements.txt)

Needs the CharMorph add-on with its character database: by default in vendor/CharMorph (with vendor/CharMorph/data being the
CharMorph-db repository); set CHARMORPH_DIR to use another place.  Output: pipeline/out/chars/<id>/."""
import json, math, os, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
sys.path.insert(0, ROOT)
E = os.environ.get
CID = sys.argv[-1] if len(sys.argv) > 1 else E('CHAR_ID', '')

def load_roster():
    r = json.load(open(E('ROSTER') or os.path.join(REPO, 'game', 'characters', 'roster.json'), encoding='utf-8'))
    return {c['id']: c for c in r['characters']}

# ---------------------------------------------------------------- spec -> CharMorph settings (no Blender needed: tested in tests/)
BODY = {   # build -> (male preset, female preset, mass, tone)
    'slim': ('type_lightbody', 'type_slender01', 0.0, 0.45),
    'average': ('type_average01', 'type_normobody', 0.2, 0.35),
    'athletic': ('type_athletic', 'type_athletic', 0.15, 0.85),
    'heavy': ('type_heavybody', 'type_heavybody', 0.65, 0.25),
    'muscular': ('type_vigorous01', 'type_vigorous01', 0.45, 0.95),
    'giant': ('type_giant_muscled', 'type_giant_muscled', 0.6, 0.9),
    'old': ('type_slender01', 'type_slender01', 0.05, 0.2),
}
HEAD_OK = ('short', 'turban', 'crown', 'bald', 'own', 'jata', 'wild', 'bun', 'braid', 'braid_front', 'loose')
LONG_HAIR = ('bun', 'braid', 'braid_front', 'loose')       # women's long hair (lib_scene.long_hair)

def long_hair_kind(c, years, female):
    """How a woman wears her long hair: the roster's head field if it names a style, else read from the hair description
    (braided / bun or knot / unbound, loose or wild), else a long braid over the shoulder for young women and a large low
    bun for older ones.  HAIR=<kind> in the environment overrides it for one build (e.g. HAIR=loose draupadi)."""
    if not female: return None
    if E('HAIR') in LONG_HAIR: return E('HAIR')
    if c.get('head') in LONG_HAIR: return c['head']
    h = str(c.get('hair', '')).lower()
    if 'braid' in h: return 'braid_front' if years < 35 else 'braid'
    if 'bun' in h or 'knot' in h: return 'bun'
    if any(k in h for k in ('unbound', 'loose', 'wild', 'wet')): return 'loose'
    return 'braid_front' if years < 30 else 'bun'
BEARD_OK = ('none', 'stubble', 'moustache', 'full', 'long')

def plan(c):
    """Everything the build needs, from one roster entry.  Pure Python, so it can be checked without Blender."""
    female = c.get('sex', 'male') == 'female'
    build = c.get('build', 'average') if c.get('build') in BODY else 'average'
    male_p, fem_p, mass, tone = BODY[build]
    age = float(c.get('age', 30))
    meta_age = max(-0.35, min(1.0, (age - 25.0) / 50.0))
    head = c.get('head', 'own' if female else 'short'); head = head if head in HEAD_OK else 'short'
    if female and head in ('short',) + LONG_HAIR: head = 'own'
    if not female and head in LONG_HAIR: head = 'wild'
    hair_txt = str(c.get('hair', '')).lower(); props_txt = ' '.join(str(x) for x in (c.get('props') or [])).lower()
    style = c.get('style', 'queen' if female else 'warrior')
    long_hair = long_hair_kind(c, age, female) if head == 'own' else None
    flowers = bool(long_hair) and style not in ('mourning',) and (
        'flower' in hair_txt or 'garland' in props_txt or (style in ('queen', 'maid') and age < 50))
    beard = 'none' if female else (c.get('beard') if c.get('beard') in BEARD_OK else 'none')
    skin = c.get('skin') or [0.30, 0.13, 0.068]
    skin = tuple(max(0.02, min(0.6, float(v))) for v in skin[:3])
    grey = age >= 55
    hair_col = (0.34, 0.33, 0.32) if age >= 65 else (0.15, 0.145, 0.14) if grey else None
    grey_frac = round(max(0.0, min(0.95, (age - 45.0) / 50.0)), 3)          # share of white hairs (curves hair)
    htx = hair_txt.replace('white cloth', '')
    if 'white' in htx: grey_frac = max(grey_frac, 0.9)
    elif 'grey' in htx or 'gray' in htx: grey_frac = max(grey_frac, 0.35 if any(k in htx for k in ('going grey', 'streak', 'black and grey')) else 0.6)
    height = float(c.get('height_cm', 165 if female else 175))
    return dict(id=c['id'], name=c.get('name', c['id']), model='mb_female' if female else 'mb_male', female=female,
                body=fem_p if female else male_p, pheno=c.get('phenotype', 'phenotype_south_asian'), age=meta_age, mass=mass, tone=tone,
                pose='standing_basic', hairstyle='back1' if female and head == 'own' else '', head=head, beard=beard, skin=skin,
                hair_col=hair_col, height=height, style=style, style_spec=c.get('style_spec'),
                years=age, grey=grey_frac, long_hair=long_hair, flowers=flowers, curl=0.6 if 'curl' in hair_txt else 0.0,
                hair_len=0.62 if 'very long' in hair_txt else 0.52,
                turban_col=tuple(c['turban_col']) if c.get('turban_col') else None, crown=head == 'crown' or bool(c.get('crown')),
                props=[str(x) for x in (c.get('props') or [])])

def style_for(p, W):
    """Clothing style: a known one of wardrobe.STYLES, or the roster's own style_spec laid over a safe base."""
    base = dict(W.STYLES['queen' if p['female'] else 'warrior'])
    if p['style'] in W.STYLES and not p['style_spec']: return p['style'], W.STYLES[p['style']]
    spec = dict(base); spec.update(p['style_spec'] or {})
    if p['female'] and not spec.get('blouse'): spec['blouse'] = spec.get('sash', (0.3, 0.02, 0.03))
    if p['female'] and not spec.get('gold_belt'): spec['slim_waist'] = False          # the wide cloth band covers the top of the skirt
    if p['female']: spec['gear'] = spec.get('gear') if spec.get('gear') in (None, 'bow') else None
    for k, v in list(spec.items()):
        if isinstance(v, list): spec[k] = tuple(tuple(x) if isinstance(x, list) else x for x in v)
    name = 'x_' + p['id']; W.STYLES[name] = spec
    return name, spec

# ---------------------------------------------------------------- build (Blender)
def charmorph_body(p):
    import bpy, addon_utils
    cm_dir = E('CHARMORPH_DIR', os.path.join(REPO, 'vendor'))
    sys.path.insert(0, cm_dir)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    addon_utils.enable('rigify', default_set=True)
    import CharMorph
    CharMorph.register()
    from CharMorph import common
    wm = bpy.context.window_manager; ui = wm.charmorph_ui
    ui.base_model = p['model']
    print('import', bpy.ops.charmorph.import_char())
    m = common.manager.morpher
    m.set_L1('Caucasian')
    try:
        ui.morph_preset = p['pheno']; ui.morph_preset_mix = True
    except Exception as e: print('phenotype', e)
    ui.morph_preset = p['body']
    cm = wm.charmorphs; cm.meta_age = p['age']; cm.meta_tone = p['tone']; cm.meta_mass = p['mass']
    m.update()
    obj = bpy.context.view_layer.objects.active
    if p['hairstyle']:
        try:
            ui.hair_style = p['hairstyle']; ui.hair_scalp = False; ui.hair_color = 'CY Natural Black'
            print('hair', bpy.ops.charmorph.hair_create())
            if p['hair_col']:
                for ps in obj.particle_systems:
                    mt = obj.material_slots[ps.settings.material - 1].material if ps.settings.material and ps.settings.material <= len(obj.material_slots) else None
                    for nd in (mt.node_tree.nodes if mt and mt.node_tree else []):
                        if nd.type == 'BSDF_HAIR_PRINCIPLED':
                            nd.parametrization = 'COLOR'; nd.inputs['Color'].default_value = (*p['hair_col'], 1)
        except Exception as e: print('hair', e)
    ui.fin_rig = True; ui.fin_subdivision = 'RO'; ui.fin_morph = 'AL'
    try: ui.rig = 'tweaked'
    except Exception as e: print('rig', e)
    print('finalize', bpy.ops.charmorph.finalize())
    rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE' and o.data.get('rig_id'))
    bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.context.view_layer.objects.active = rig
    try:
        ui.pose_ik2fk = False; ui.pose = p['pose']; print('pose', bpy.ops.charmorph.apply_pose())
    except Exception as e: print('pose', e)
    on = p['model']; body = bpy.data.objects.get(on) or next(o for o in bpy.data.objects if o.type == 'MESH' and o.parent is None)
    if body.name != on: body.name = on
    if rig.name != on + '_rig': rig.name = on + '_rig'
    return body, rig

def build(p, out):
    import bpy
    if E('BODY_BACKEND', 'charmorph') == 'mpfb':      # CC0 MakeHuman body through MPFB2 (body_mpfb.py)
        import body_mpfb; body, rig = body_mpfb.make_body(p)
    else: body, rig = charmorph_body(p)
    # clothes and hair
    import lib_scene as L, lib_outfit as O, wardrobe as W
    style, st = style_for(p, W)
    spec = dict(src='', skin=p['skin'], style=style, head=p['head'], beard=p['beard'], id=p['id'], years=p.get('years', 30),
                grey=p.get('grey', 0.0), build=p.get('body'), style_name=p['style'])
    if p['hair_col']: spec['hair_col'] = p['hair_col']
    if p['turban_col']: spec['turban_col'] = p['turban_col']
    if p['crown']: spec['crown'] = True
    if any('blindfold' in x.lower() for x in p.get('props', [])): spec['blindfold'] = True
    if p['age'] > 0.5: spec['age'] = min(1.0, p['age'])
    W.build(body, rig, spec, sim=E('CLOTH_SIM', '1') == '1')
    root = O.root_all('Root_' + p['id'])
    # height: MB-Lab bodies are about 1.75 m (male) or 1.65 m (female); scale to the roster height
    bpy.context.view_layer.update()
    zs = [(body.matrix_world @ v.co).z for v in body.data.vertices]; h0 = max(zs) - min(zs)
    k = p['height'] / 100.0 / h0 if h0 > 0.5 else 1.0
    root.scale = (k, k, k); bpy.context.view_layer.update(); H = h0 * k
    os.makedirs(out, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, p['id'] + '.blend'), compress=True)
    return body, rig, H

# ---------------------------------------------------------------- .glb export
SKIN_CLOTH = ('dhoti', 'blouse', 'waist_sash', 'uttariya', 'strap', 'choli', 'shawl', 'belt', 'kamarband', 'necklace', 'mala')

def _flat_colour(m):
    """One plain colour for a node material (the .glb keeps plain values only): a colour stored by the material's maker
    ('cm_color'), the MPFB skin colour, an unlinked Principled base colour, or the colour / melanin of a hair shader."""
    if m is None: return None
    if m.get('cm_color') is not None: return tuple(m['cm_color'])[:3]
    if not m.node_tree: return None
    for nd in m.node_tree.nodes:
        if nd.type == 'GROUP' and nd.node_tree and nd.node_tree.name == 'MpfbSkinMasterColor' and 'SkinColor' in nd.inputs:
            return tuple(nd.inputs['SkinColor'].default_value)[:3]
    for nd in m.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            if not nd.inputs['Base Color'].is_linked: return tuple(nd.inputs['Base Color'].default_value)[:3]
            for mx in m.node_tree.nodes:                  # a procedural colour: the plain colour fed into its mix
                if mx.type == 'MIX_RGB' and not mx.inputs[1].is_linked: return tuple(c * 0.8 for c in mx.inputs[1].default_value[:3])
            return None
        if nd.type == 'BSDF_HAIR_PRINCIPLED':
            if nd.parametrization == 'COLOR': return tuple(nd.inputs['Color'].default_value)[:3]
            return (0.022, 0.015, 0.011)
    return None

def _needs_flat(m):
    if m is None or not m.node_tree: return False
    for nd in m.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            return nd.inputs['Base Color'].is_linked or m.get('cm_color') is not None
    return True                                   # group or hair shaders: the exporter cannot read them

def _flat_material(m, col, cache):
    import bpy
    if m.name in cache: return cache[m.name]
    f = bpy.data.materials.new(m.name + '_glb'); f.use_nodes = True; pr = f.node_tree.nodes['Principled BSDF']
    pr.inputs['Base Color'].default_value = (*col, 1.0)
    met = 0.0; rough = 0.6
    for nd in m.node_tree.nodes:
        if nd.type == 'BSDF_PRINCIPLED':
            met = nd.inputs['Metallic'].default_value
            if not nd.inputs['Roughness'].is_linked: rough = nd.inputs['Roughness'].default_value
    pr.inputs['Metallic'].default_value = met; pr.inputs['Roughness'].default_value = rough
    cache[m.name] = f
    return f

def _hair_proxies(body, rig, root):
    """Meshes that stand for the hair in the .glb (hair strands do not export): coarse tubes along every n-th strand of
    each Curves hair object, and for particle hair a shell over its area.  Temporary: removed after the export."""
    import bpy, bmesh, numpy as np, lib_scene as L
    out = []
    for o in [o for o in bpy.data.objects if o.type == 'CURVES' and not o.hide_render]:
        cv = o.data; n = len(cv.curves)
        if not n: continue
        pts = np.zeros(len(cv.points) * 3, np.float32); cv.position_data.foreach_get('vector', pts); pts = pts.reshape(-1, 3)
        M = np.array(o.matrix_world); pts = pts @ M[:3, :3].T + M[:3, 3]
        sizes = np.array([c.points_length for c in cv.curves]); off = np.r_[0, np.cumsum(sizes)[:-1]]
        step = max(1, n // 900); bm = bmesh.new(); r = 0.0035 if n > 5000 else 0.0025
        for i in range(0, n, step):
            P = pts[off[i]:off[i] + sizes[i]]
            if len(P) < 2: continue
            P = P[np.linspace(0, len(P) - 1, min(len(P), 8)).astype(int)]
            rings = []
            for k, p in enumerate(P):
                t = P[min(k + 1, len(P) - 1)] - P[max(k - 1, 0)]; t /= max(np.linalg.norm(t), 1e-9)
                a = np.cross(t, [0.3, 0.5, 0.8]); a /= max(np.linalg.norm(a), 1e-9); b = np.cross(t, a)
                rr = r * (1 - 0.6 * k / (len(P) - 1))
                rings.append([bm.verts.new(p + (a * np.cos(q) + b * np.sin(q)) * rr) for q in np.linspace(0, 2 * np.pi, 4, endpoint=False)])
            for r0, r1 in zip(rings[:-1], rings[1:]):
                for j in range(4): bm.faces.new((r0[j], r0[(j + 1) % 4], r1[(j + 1) % 4], r1[j]))
        me = bpy.data.meshes.new(o.name + '_glb'); bm.to_mesh(me); bm.free()
        g = o.data.attributes.get('grey'); gf = 0.0
        if g is not None:
            a_ = np.zeros(n, np.float32); g.data.foreach_get('value', a_); gf = float(a_.mean())
        base = _flat_colour(o.data.materials[0] if len(o.data.materials) else None) or (0.022, 0.015, 0.011)
        col = tuple(base[j] * (1 - gf) + 0.55 * gf for j in range(3))
        m = bpy.data.materials.new(o.name + '_glb_mat'); m.use_nodes = True; m['cm_color'] = col; me.materials.append(m)
        pr = m.node_tree.nodes['Principled BSDF']; pr.inputs['Base Color'].default_value = (*col, 1.0); pr.inputs['Roughness'].default_value = 0.7
        px = bpy.data.objects.new(o.name + '_glb', me); bpy.context.scene.collection.objects.link(px); px.parent = root
        px.matrix_world = __import__('mathutils').Matrix.Identity(4); px.hide_render = True; out.append(px)
    # particle hair (short hair, hair under a turban, beards): a shell over the area it grows from
    for ps in body.particle_systems:
        vgn = ps.vertex_group_density
        if not vgn or vgn not in body.vertex_groups or ps.name.startswith('lashes'): continue
        st = ps.settings; m = body.material_slots[st.material - 1].material if 0 < st.material <= len(body.material_slots) else None
        col = _flat_colour(m) or (0.022, 0.015, 0.011)
        w = L.vg_weights(body, vgn)
        cap = L.hair_cap(body, rig, w, tuple(c_ * 2 for c_ in col), offset=0.0006 if ps.name.startswith('brow') else 0.002 if 'beard' in ps.name else 0.004, name=ps.name + '_glb')
        cap.data.materials[0]['cm_color'] = col; cap.hide_render = True; out.append(cap)
    return out

def _skin_to_rig(objs, body, rig):
    """Make clothes, jewellery, props and hair meshes skinned to the rig, so the .glb (which keeps the rest pose) has them
    where the body is: each vertex gets the bone weights of the nearest body point (clothes) or one bone (rigid pieces),
    and is moved back from the posed place to the rest place by the inverse of the same bone blend.  An Armature modifier
    poses it again, so the renders do not change."""
    import bpy, numpy as np, mathutils
    from mathutils.kdtree import KDTree
    import lib_outfit as O
    co = O.posed_co(body); kd = KDTree(len(co))
    for i, p in enumerate(co): kd.insert(p, i)
    kd.balance()
    defs = [g for g in body.vertex_groups if g.name.startswith('DEF-') and g.name in rig.data.bones]
    gi = {g.index: j for j, g in enumerate(defs)}
    W = np.zeros((len(body.data.vertices), len(defs)), np.float32)
    for v in body.data.vertices:
        for g in v.groups:
            j = gi.get(g.group)
            if j is not None: W[v.index, j] = g.weight
    W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
    # clothes, hair and cords follow the trunk and legs, never the arms: a sash end that hangs by the hand in the
    # standing pose must not be dragged along when the arm moves (animations).  A second tree without the arm vertices.
    arm_j = [j for j, g in enumerate(defs) if g.name.startswith(('DEF-upper_arm', 'DEF-forearm', 'DEF-hand', 'DEF-f_', 'DEF-thumb', 'DEF-palm', 'DEF-elbow'))]
    no_arm = np.nonzero(W[:, arm_j].sum(1) < 0.05)[0] if arm_j else np.arange(len(co))
    kd2 = KDTree(len(no_arm))
    for i in no_arm: kd2.insert(co[int(i)], int(i))
    kd2.balance()
    pvm = next((m for m in body.modifiers if m.type == 'ARMATURE' and m.use_multi_modifier and m.vertex_group), None)
    Wpv = None
    if pvm is not None and pvm.vertex_group in body.vertex_groups:      # MPFB blends in volume-preserving skinning there
        import lib_scene as L; Wpv = L.vg_weights(body, pvm.vertex_group)
    Ra = np.array(rig.matrix_world); Rai = np.linalg.inv(Ra)
    D = np.array([np.array(rig.pose.bones[g.name].matrix) @ np.linalg.inv(np.array(rig.data.bones[g.name].matrix_local)) for g in defs])   # (nb,4,4)
    root = rig.parent
    n_done = 0
    for ob in objs:
        if ob.type != 'MESH' or not len(ob.data.vertices): continue
        if any(m.type == 'ARMATURE' for m in ob.modifiers): continue
        if ob.parent is not rig or ob.parent_type != 'OBJECT':                     # glTF wants skinned meshes under their armature
            mw = ob.matrix_world.copy(); ob.parent = rig; ob.parent_type = 'OBJECT'; ob.matrix_world = mw
        bpy.context.view_layer.update()
        Mo = np.array(ob.matrix_world); Moi = np.linalg.inv(Mo)
        V = np.array([v.co[:] for v in ob.data.vertices]); P = V @ Mo[:3, :3].T + Mo[:3, 3]
        cloth = ob.name.split('.')[0].startswith(SKIN_CLOTH + ('hair_long', 'hair_wild', 'hair_jata'))
        near = np.array([(kd2 if cloth else kd).find(p)[1] for p in P])
        if cloth: Wv = W[near]
        else:
            j = int(np.argmax(W[near].sum(0))); Wv = np.zeros((len(V), len(defs)), np.float32); Wv[:, j] = 1.0
        Dv = np.einsum('nb,bij->nij', Wv, D)                                      # blended deform (armature space)
        Q = np.c_[P, np.ones(len(P))] @ Rai.T                                    # posed, armature space
        Q0 = np.einsum('nij,nj->ni', np.linalg.inv(Dv), Q)                          # rest, armature space
        V0 = (Q0 @ Ra.T) @ Moi.T
        for v, c in zip(ob.data.vertices, V0[:, :3]): v.co = c
        used = np.nonzero(Wv.sum(0) > 0)[0]
        for j in used:
            vg = ob.vertex_groups.get(defs[j].name) or ob.vertex_groups.new(name=defs[j].name)
            nz = np.nonzero(Wv[:, j] > 1e-4)[0]
            for i in nz: vg.add([int(i)], float(Wv[i, j]), 'REPLACE')
        am = ob.modifiers.new('rig', 'ARMATURE'); am.object = rig; am.use_vertex_groups = True; am.use_deform_preserve_volume = False
        ob.modifiers.move(len(ob.modifiers) - 1, 0)                              # pose first, then thicken / displace
        if cloth and Wpv is not None:
            # deform exactly like the body under it: the same blend of plain and volume-preserving skinning
            vg = ob.vertex_groups.get(pvm.vertex_group) or ob.vertex_groups.new(name=pvm.vertex_group)
            wp = Wpv[near]
            for i in np.nonzero(wp > 1e-4)[0]: vg.add([int(i)], float(wp[i]), 'REPLACE')
            a2 = ob.modifiers.new('rig_pv', 'ARMATURE'); a2.object = rig; a2.use_multi_modifier = True; a2.vertex_group = pvm.vertex_group
            a2.use_deform_preserve_volume = True; ob.modifiers.move(len(ob.modifiers) - 1, 1)
            # that blend has no closed inverse: correct the rest shape until it poses back onto the original place
            Dinv = np.linalg.inv(Dv)[:, :3, :3]; A = Moi[:3, :3] @ Ra[:3, :3]; Ai = Rai[:3, :3]
            vis = [(m, m.show_viewport) for m in ob.modifiers if m.type != 'ARMATURE']
            for m, _ in vis: m.show_viewport = False
            for it in range(6):
                bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me = e.to_mesh()
                Ev = np.array([v.co[:] for v in me.vertices]); e.to_mesh_clear()
                Ew = Ev @ Mo[:3, :3].T + Mo[:3, 3]; err = P - Ew
                if np.abs(err).max() < 2e-5: break
                dv = np.einsum('nij,nj->ni', Dinv, err @ Ai.T) @ A.T
                cur = np.array([v.co[:] for v in ob.data.vertices]) + dv
                for v, c_ in zip(ob.data.vertices, cur): v.co = c_
            for m, s_ in vis: m.show_viewport = s_
            print('glb skin %s: rest shape error %.2f mm after %d steps' % (ob.name, np.linalg.norm(err, axis=1).max() * 1000, it + 1))
        n_done += 1
    bpy.context.view_layer.update()
    print('glb: %d meshes skinned to the rig' % n_done)

def _glb_set_extras(path, extras):
    """Write extras into the first scene of a .glb (three.js GLTFLoader puts them in gltf.scene.userData)."""
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest = b[20 + n:]
    sc = J.setdefault('scenes', [{}])[J.get('scene', 0)]; sc.setdefault('extras', {}).update(extras)
    for a in J.get('animations', []):
        m = extras.get('rathayuga_clips', {}).get(a.get('name'))
        if m: a.setdefault('extras', {}).update(m)
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    out = struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest
    open(path, 'wb').write(out)

def _animation_skeleton(body, rig):
    """The animation set (anim.py): a clean DEF-bone skeleton keyed with every clip.  Returns (skeleton, meta) or (None, None)."""
    import bpy, anim
    try:
        female = body.name == 'mb_female'
        k = float(rig.matrix_world.to_scale()[0])
        sk, _ = anim.skeleton_from_rig(rig, body)
        skel = anim.build_skeleton(rig, name=rig.name.replace('_rig', '') + '_skeleton')
        names = [c for c in (E('ANIM_CLIPS') or ','.join(anim.CLIP_ORDER)).split(',') if c in anim.CLIP_ORDER]
        meta = anim.make_clips(skel, sk, female, scale=k, names=names)
        info = dict(fps=anim.FPS, root_motion='in_place', forward='+z', gait='female' if female else 'male',
                    note='speed: metres per second the character must move at for the feet not to slide (scale playback by actual/speed)',
                    feet=anim.foot_pivots_world(sk, rig.matrix_world), clips=meta)
        return skel, info
    except Exception as e:
        import traceback; traceback.print_exc(); print('animations failed:', e)
        return None, None

def export_glb(out, pid, body=None, rig=None):
    """The character as a .glb for the game: the skinned body in its rest pose with clothes, jewellery, props and a
    stand-in for the hair skinned to the same rig (so they stay on the body however the game poses it), and plain
    base colours on every material (Blender's node colours do not export).
    With ANIM=1 (default) the .glb has the animation set of anim.py: the skin is bound to a clean skeleton of the
    rig's DEF bones only (no Rigify control or helper chains) and every clip is a named animation; the clip speeds and
    loop flags are in the scene extras ('rathayuga_clips') and in <id>_anims.json next to the .glb."""
    import bpy, addon_utils
    addon_utils.enable('io_scene_gltf2', default_set=True)
    body = body or next((o for o in bpy.data.objects if o.type == 'MESH' and o.name in ('mb_male', 'mb_female')), None)
    rig = rig or next((o for o in bpy.data.objects if o.type == 'ARMATURE' and not o.name.startswith('WGT-')), None)
    tmp = []
    if body is not None and rig is not None:
        for o in [o for o in bpy.data.objects if o.type == 'CURVE' and not o.hide_render]:      # cords, turban rope: real meshes
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.convert(target='MESH')
        tmp = _hair_proxies(body, rig, rig.parent)
        parts = [o for o in bpy.data.objects if o.type == 'MESH' and o is not body and not o.name.startswith('WGT-')
                 and (not o.hide_render or o in tmp) and not any(m.type == 'ARMATURE' for m in o.modifiers)]
        _skin_to_rig(parts, body, rig)
    skel, anim_info = (None, None)
    if body is not None and rig is not None and E('ANIM', '1') == '1':
        skel, anim_info = _animation_skeleton(body, rig)
    moved = []                                                   # (object, modifier or None, old parent) to put back
    if skel is not None:
        for o in bpy.data.objects:
            if o.type != 'MESH': continue
            mods = [m for m in o.modifiers if m.type == 'ARMATURE' and m.object is rig]
            if not mods: continue
            for m in mods: m.object = skel; moved.append((o, m, None))
            if o.parent is rig:
                mw = o.matrix_world.copy(); o.parent = skel; o.matrix_world = mw; moved.append((o, None, rig))
    sel = [o for o in bpy.data.objects if o.type in ('MESH', 'ARMATURE') and (not o.hide_render or o in tmp) and not o.name.startswith('WGT-')
           and not (skel is not None and o is rig)]
    if skel is not None and skel not in sel: sel.append(skel)
    cache = {}; swaps = []
    for o in sel:
        if o.type != 'MESH': continue
        for sl in o.material_slots:
            m = sl.material
            if not _needs_flat(m): continue
            col = _flat_colour(m)
            if col is None: continue
            swaps.append((sl, m)); sl.material = _flat_material(m, col, cache)
    for o in bpy.data.objects: o.select_set(o in sel)
    quiet = [m for o in bpy.data.objects for m in o.modifiers if m.type == 'PARTICLE_SYSTEM' and m.show_viewport]
    for m in quiet: m.show_viewport = False                    # particles do not export; skip them while clips are sampled
    path = os.path.join(out, pid + '.glb')
    anim_opts = dict(export_animations=False)
    if skel is not None:
        anim_opts = dict(export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=E('ANIM_SAMPLING', '0') == '1', export_frame_step=1,
                         export_anim_slide_to_zero=False, export_optimize_animation_size=True, export_reset_pose_bones=True)
    try:
        t0 = time.time()
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG',
                                  export_jpeg_quality=85, **anim_opts)
        print('glb export %.0f s' % (time.time() - t0))
        if anim_info:
            _glb_set_extras(path, {'rathayuga_clips': anim_info['clips'], 'rathayuga_anim': {k: v for k, v in anim_info.items() if k != 'clips'}})
            json.dump(anim_info, open(os.path.join(out, pid + '_anims.json'), 'w'), indent=1)
    finally:
        for m in quiet: m.show_viewport = True
        for sl, m in swaps: sl.material = m
        for o, m, par in reversed(moved):
            if m is not None: m.object = rig
            elif par is not None:
                mw = o.matrix_world.copy(); o.parent = par; o.matrix_world = mw
        if skel is not None:
            acts = [t.strips[0].action for t in skel.animation_data.nla_tracks if t.strips] if skel.animation_data else []
            arm = skel.data; bpy.data.objects.remove(skel); bpy.data.armatures.remove(arm)
            for a in acts: bpy.data.actions.remove(a)
        for o in tmp: bpy.data.objects.remove(o)
    return path

def portraits(p, out, H):
    import bpy, mathutils
    import lib_scene as L
    sc = L.setup_cycles(spp=int(E('SPP', '64')), w=768, h=1024)
    w = bpy.data.worlds.new('Studio'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.16, 0.14, 0.12, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.6
    me = bpy.data.meshes.new('backdrop'); v = []; f = []                       # curved studio backdrop
    N = 40
    for i in range(N + 1):
        a = i / N * math.pi / 2; y = 3.0 + 1.5 * math.sin(a); z = 1.5 - 1.5 * math.cos(a)
        v += [(-6, y - 1.5 if i else -4, 0 if not i else z), (6, y - 1.5 if i else -4, 0 if not i else z)]
    for i in range(N): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    v += [(-6, 3.0, 1.5), (6, 3.0, 1.5), (6, 3.0, 6), (-6, 3.0, 6)]; f.append((len(v) - 4, len(v) - 3, len(v) - 2, len(v) - 1))
    me.from_pydata(v, [], f); [setattr(q, 'use_smooth', True) for q in me.polygons]; bd = bpy.data.objects.new('backdrop', me); sc.collection.objects.link(bd)
    mat = bpy.data.materials.new('backdrop'); mat.use_nodes = True; mat.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.20, 0.17, 0.14, 1); me.materials.append(mat)
    def light(name, loc, energy, size, col):
        d = bpy.data.lights.new(name, 'AREA'); d.energy = energy; d.size = size; d.color = col
        o = bpy.data.objects.new(name, d); o.location = loc; sc.collection.objects.link(o)
        o.rotation_euler = (mathutils.Vector((0, 0, H * 0.75)) - mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light('key', (-1.6, -2.2, H + 0.6), 420, 1.6, (1.0, 0.9, 0.78)); light('fill', (2.2, -1.8, H * 0.6), 120, 2.5, (0.8, 0.88, 1.0)); light('rim', (1.2, 2.0, H + 0.8), 380, 1.0, (1.0, 0.85, 0.65))
    sc.view_settings.look = 'AgX - Medium High Contrast'; shots = []
    for tag, cam, tgt, lens, wh in (('portrait', (0.25, -2.4, H - 0.12), (0, 0, H - 0.3), 85, (768, 1024)), ('body', (0.35, -4.9, H * 0.55), (0, 0, H * 0.5), 50, (768, 1152))):
        sc.render.resolution_x, sc.render.resolution_y = wh
        L.camera(cam, tgt, lens=lens, fstop=2.8 if tag == 'portrait' else 5.6)
        sc.render.filepath = os.path.join(out, '%s_%s.jpg' % (p['id'], tag)); bpy.ops.render.render(write_still=True); shots.append(sc.render.filepath)
    return shots

if __name__ == '__main__':
    R = load_roster()
    if CID not in R: raise SystemExit('unknown character id %r; known: %s' % (CID, ', '.join(sorted(R))))
    p = plan(R[CID]); out = os.path.join(ROOT, 'out', 'chars', CID); t = time.time()
    print('PLAN', json.dumps(p))
    body, rig, H = build(p, out)
    glb = None
    if E('GLB', '1') == '1':
        try: glb = export_glb(out, CID, body, rig)
        except Exception as e: print('GLB export failed:', e)
    shots = portraits(p, out, H)
    info = dict(id=CID, name=p['name'], height_m=round(H, 3), style=p['style'], seconds=round(time.time() - t), glb=os.path.basename(glb) if glb else None,
                glb_mb=round(os.path.getsize(glb) / 1e6, 1) if glb else None, images=[os.path.basename(s) for s in shots])
    json.dump(info, open(os.path.join(out, CID + '.json'), 'w'), indent=1)
    print('CHAR OK', json.dumps(info), flush=True)
    sys.stdout.flush(); sys.stderr.flush(); os._exit(0)      # Blender as a module can crash while it closes; everything is saved
