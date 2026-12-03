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
HEAD_OK = ('short', 'turban', 'crown', 'bald', 'own')
BEARD_OK = ('none', 'stubble', 'moustache', 'full', 'long')

def plan(c):
    """Everything the build needs, from one roster entry.  Pure Python, so it can be checked without Blender."""
    female = c.get('sex', 'male') == 'female'
    build = c.get('build', 'average') if c.get('build') in BODY else 'average'
    male_p, fem_p, mass, tone = BODY[build]
    age = float(c.get('age', 30))
    meta_age = max(-0.35, min(1.0, (age - 25.0) / 50.0))
    head = c.get('head', 'own' if female else 'short'); head = head if head in HEAD_OK else 'short'
    if female and head == 'short': head = 'own'
    beard = 'none' if female else (c.get('beard') if c.get('beard') in BEARD_OK else 'none')
    skin = c.get('skin') or [0.30, 0.13, 0.068]
    skin = tuple(max(0.02, min(0.6, float(v))) for v in skin[:3])
    grey = age >= 55
    hair_col = (0.34, 0.33, 0.32) if age >= 65 else (0.15, 0.145, 0.14) if grey else None
    height = float(c.get('height_cm', 165 if female else 175))
    return dict(id=c['id'], name=c.get('name', c['id']), model='mb_female' if female else 'mb_male', female=female,
                body=fem_p if female else male_p, pheno=c.get('phenotype', 'phenotype_south_asian'), age=meta_age, mass=mass, tone=tone,
                pose='standing_basic', hairstyle='back1' if female and head == 'own' else '', head=head, beard=beard, skin=skin,
                hair_col=hair_col, height=height, style=c.get('style', 'queen' if female else 'warrior'), style_spec=c.get('style_spec'),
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
    spec = dict(src='', skin=p['skin'], style=style, head=p['head'], beard=p['beard'])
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

def export_glb(out, pid):
    import bpy, addon_utils
    addon_utils.enable('io_scene_gltf2', default_set=True)
    for o in bpy.data.objects: o.select_set(o.type in ('MESH', 'ARMATURE') and not o.hide_render and not o.name.startswith('WGT-'))
    path = os.path.join(out, pid + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_animations=False, export_image_format='JPEG', export_jpeg_quality=85)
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
        try: glb = export_glb(out, CID)
        except Exception as e: print('GLB export failed:', e)
    shots = portraits(p, out, H)
    info = dict(id=CID, name=p['name'], height_m=round(H, 3), style=p['style'], seconds=round(time.time() - t), glb=os.path.basename(glb) if glb else None,
                glb_mb=round(os.path.getsize(glb) / 1e6, 1) if glb else None, images=[os.path.basename(s) for s in shots])
    json.dump(info, open(os.path.join(out, CID + '.json'), 'w'), indent=1)
    print('CHAR OK', json.dumps(info), flush=True)
    sys.stdout.flush(); sys.stderr.flush(); os._exit(0)      # Blender as a module can crash while it closes; everything is saved
