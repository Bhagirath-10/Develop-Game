"""CC0 body backend for char_build.py: MPFB2 (MakeHuman for Blender) instead of CharMorph / MB-Lab.

    BODY_BACKEND=mpfb python pipeline/char_build.py <character id>

`make_body(p)` takes the plan dict of char_build.plan() and returns (body, rig) named like CharMorph's
('mb_male' / 'mb_female' and '<that>_rig', a Rigify rig with the DEF-* bones and vertex groups wardrobe.py uses), already
in a relaxed standing pose, with real-looking brown skin (lib_scene.real_skin_mpfb: colour zones, pores, shine, scattering,
age lines), a slightly asymmetric face, brown eyes, hair-card eyebrows (lib_scene.brow_cards), a scalp vertex group
'hair_Caucasian' for wardrobe.head() and, for women with head == 'own', long hair (lib_scene.long_hair).

Everything it loads is CC0 (MakeHuman / MPFB2 assets); the MPFB2 code is GPL-3 and is only used as a tool.  No MB-Lab or
CharMorph-db file is used.

What it needs (pinned, so a GitHub runner builds the same bodies):
  * MPFB2: https://github.com/makehumancommunity/mpfb2 at commit d9648f3257a0b9712281d466245f30d656250154.
    Its src/mpfb folder is the Blender extension (code + CC0 data: base mesh, targets, rigify.human rig and weights,
    skin node trees, procedural eye node tree).  Either install it as a user extension, e.g.
        ln -s $PWD/vendor/mpfb2/src/mpfb ~/.config/blender/4.2/extensions/user_default/mpfb
    or set MPFB_DIR=<...>/src/mpfb and make_body() creates that link itself.  Default: the installed extension.
    The Rigify add-on (bundled with Blender) must be available.
  * MakeHuman: https://github.com/makehumancommunity/makehuman at commit a8bc2d54ff0ac92e78ff71431b1023eda42bf482,
    only the folders makehuman/data/eyes (high-poly eye mesh) and makehuman/data/skins (default.mhmat).
    Set MAKEHUMAN_DATA to the folder that holds eyes/ and skins/.  Default: <repo>/vendor/makehuman/data if it
    exists, else /home/user/gh/makehuman/makehuman/data.
    Sparse checkout for CI:
        git clone --filter=blob:none --no-checkout https://github.com/makehumancommunity/makehuman vendor/mh
        git -C vendor/mh sparse-checkout set makehuman/data/eyes makehuman/data/skins
        git -C vendor/mh checkout a8bc2d54ff0ac92e78ff71431b1023eda42bf482
        mkdir -p vendor/makehuman && ln -s ../mh/makehuman/data vendor/makehuman/data
"""
import math, os, sys, time
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
E = os.environ.get
EXT = 'bl_ext.user_default.mpfb'

def makehuman_data():
    d = E('MAKEHUMAN_DATA')
    if d: return d
    v = os.path.join(REPO, 'vendor', 'makehuman', 'data')
    return v if os.path.isdir(v) else '/home/user/gh/makehuman/makehuman/data'

def enable_mpfb():
    import bpy, addon_utils
    addon_utils.enable('rigify', default_set=True)
    src = E('MPFB_DIR')
    if src:
        ext = bpy.utils.user_resource('EXTENSIONS', path='user_default', create=True)
        link = os.path.join(ext, 'mpfb')
        if os.path.realpath(link) != os.path.realpath(src):
            if os.path.islink(link): os.unlink(link)
            if not os.path.exists(link): os.symlink(os.path.abspath(src), link)
            else: print('MPFB_DIR: %s exists and is not a link to %s; using it as it is' % (link, src))
    addon_utils.enable(EXT, default_set=True)
    import importlib
    return importlib.import_module(EXT)

# ---------------------------------------------------------------- plan -> MPFB macros
# CharMorph body preset -> (muscle shift, weight shift, proportions)
BUILD = {
    'type_lightbody': (-0.05, -0.08, 0.55), 'type_slender01': (-0.05, -0.10, 0.55),
    'type_average01': (0.0, 0.0, 0.5), 'type_normobody': (0.0, 0.0, 0.5),
    'type_athletic': (0.05, -0.05, 0.65), 'type_heavybody': (-0.05, 0.12, 0.4),
    'type_vigorous01': (0.05, 0.02, 0.7), 'type_giant_muscled': (0.08, 0.05, 0.7),
}

def mpfb_age(a):
    """CharMorph-style age (-0.35..1, 0 = 25 years, 1 = 75) -> MPFB age macro (0.5 = 25 years, 1.0 = 90)."""
    years = 25.0 + 50.0 * a
    if years >= 25: return min(1.0, 0.5 + 0.5 * (years - 25.0) / 65.0)
    return max(0.0, 0.1875 + (0.5 - 0.1875) * (years - 11.0) / 14.0)

def macros(p):
    dm, dw, prop = BUILD.get(p['body'], (0.0, 0.0, 0.5))
    fem = p['female']
    h_ref = 162.0 if fem else 175.0
    m = dict(gender=0.0 if fem else 1.0, age=mpfb_age(p['age']),
             muscle=min(1.0, max(0.0, 0.28 + 0.62 * p['tone'] + dm)),
             weight=min(1.0, max(0.0, 0.42 + 0.45 * p['mass'] + dw)),
             height=min(1.0, max(0.0, 0.5 + (p['height'] - h_ref) / 120.0)),
             proportions=prop, cupsize=0.5, firmness=0.5 if p['age'] < 0.3 else 0.35)
    # the peoples of the north, the hills, the south and the forest: the mix goes a little one way or the other
    import hashlib
    d = np.random.default_rng(int(hashlib.md5(('people:' + p['id']).encode()).hexdigest()[:12], 16)).uniform(-1, 1, 2)
    af, si = 0.30 + 0.16 * float(d[0]), 0.15 + 0.12 * float(d[1])
    m['race'] = {'caucasian': round(1 - af - si, 3), 'african': round(af, 3), 'asian': round(si, 3)}
    return m

# ---------------------------------------------------------------- face
# (folder, name, negative end, positive end, largest weight); l-/r- pairs get the same value so faces stay symmetric
FACE_AXES = [
    ('nose', 'nose-scale-horiz', 'decr', 'incr', 0.5), ('nose', 'nose-scale-vert', 'decr', 'incr', 0.45),
    ('nose', 'nose-hump', 'decr', 'incr', 0.5), ('nose', 'nose-point-width', 'decr', 'incr', 0.5),
    ('nose', 'nose-nostrils-width', 'decr', 'incr', 0.5), ('nose', 'nose-trans', 'down', 'up', 0.3),
    ('nose', 'nose-volume', 'decr', 'incr', 0.4), ('nose', 'nose-greek', 'decr', 'incr', 0.4),
    ('chin', 'chin-width', 'decr', 'incr', 0.5), ('chin', 'chin-height', 'decr', 'incr', 0.45),
    ('chin', 'chin-prominent', 'decr', 'incr', 0.45), ('chin', 'chin-bones', 'decr', 'incr', 0.45),
    ('mouth', 'mouth-scale-horiz', 'decr', 'incr', 0.45), ('mouth', 'mouth-lowerlip-volume', 'decr', 'incr', 0.5),
    ('mouth', 'mouth-upperlip-volume', 'decr', 'incr', 0.5), ('mouth', 'mouth-angles', 'down', 'up', 0.3),
    ('eyes', '%s-eye-scale', 'decr', 'incr', 0.35), ('eyes', '%s-eye-trans', 'down', 'up', 0.3),
    ('eyes', '%s-eye-height2', 'decr', 'incr', 0.4), ('eyes', '%s-eye-bag', 'decr', 'incr', 0.4),
    ('cheek', '%s-cheek-bones', 'decr', 'incr', 0.5), ('cheek', '%s-cheek-volume', 'decr', 'incr', 0.5),
    ('forehead', 'forehead-scale-vert', 'decr', 'incr', 0.45), ('forehead', 'forehead-temple', 'decr', 'incr', 0.4),
    ('eyebrows', 'eyebrows-angle', 'down', 'up', 0.4), ('ears', '%s-ear-scale', 'decr', 'incr', 0.4),
    ('head', 'head-scale-horiz', 'decr', 'incr', 0.3),
]
# what tells one man from the next across a street: the profile, the jaw, the brow, how full the face is (own seed)
FACE_MORE = [
    ('nose', 'nose-curve', 'concave', 'convex', 0.6), ('nose', 'nose-scale-depth', 'decr', 'incr', 0.6), ('nose', 'nose-point', 'down', 'up', 0.5),
    ('nose', 'nose-width2', 'decr', 'incr', 0.6), ('chin', 'chin-jaw-drop', 'decr', 'incr', 0.5), ('chin', 'chin-prognathism', 'decr', 'incr', 0.35),
    ('eyebrows', 'eyebrows-trans', 'backward', 'forward', 0.5), ('eyebrows', 'eyebrows-trans', 'down', 'up', 0.4), ('eyes', '%s-eye-trans', 'in', 'out', 0.45),
    ('eyes', '%s-eye-corner1', 'down', 'up', 0.45), ('cheek', '%s-cheek-trans', 'down', 'up', 0.5), ('cheek', '%s-cheek-inner', 'decr', 'incr', 0.5),
    ('head', 'head-fat', 'decr', 'incr', 0.55), ('head', 'head-scale-vert', 'decr', 'incr', 0.35), ('forehead', 'forehead-nubian', 'decr', 'incr', 0.45),
    ('mouth', 'mouth-trans', 'down', 'up', 0.35), ('mouth', 'mouth-scale-vert', 'decr', 'incr', 0.45),
]
FACE_GAIN = 1.45                             # (at the old strength, under a moustache and a turban, all the men were brothers)
HEAD_SHAPES = ('head-oval', 'head-round', 'head-square', 'head-rectangular', 'head-diamond', 'head-triangular', 'head-invertedtriangular')

def face_targets(p):
    """Seeded face shape for one character: a list of (target path relative to MPFB's data/targets, weight).
    The same id always gives the same face; different ids give clearly different noses, chins, lips, eyes and cheeks.
    Men lean to wider chins and stronger brows, women to finer noses and fuller lips."""
    import hashlib
    rng = np.random.default_rng(int(hashlib.md5(('face:' + p['id']).encode()).hexdigest()[:12], 16))
    fem = p['female']; out = []
    lean = {'chin-width': -0.25 if fem else 0.2, 'chin-bones': -0.2 if fem else 0.2, 'nose-scale-horiz': -0.2 if fem else 0.1,
            'mouth-lowerlip-volume': 0.2 if fem else 0.0, 'mouth-upperlip-volume': 0.15 if fem else 0.0, 'nose-hump': -0.2 if fem else 0.0}
    # natural asymmetry (no real face is a mirror image): the two sides of each paired shape differ a little, and one eye
    # sits a little higher; its own seed, so the face drawn above stays the same.  FACE_ASYM=0 keeps the face symmetric.
    ra = np.random.default_rng(int(hashlib.md5(('asym:' + p['id']).encode()).hexdigest()[:12], 16))
    asym = os.environ.get('FACE_ASYM', '1') == '1'
    for folder, name, neg, pos, mx in FACE_AXES:
        base = name.replace('%s-', '')
        v = float(np.clip(rng.normal(lean.get(base, 0.0), 0.6), -1.0, 1.0)) * mx * ((1.2 if fem else FACE_GAIN) if p.get('years', 30) >= 15 else 1.0)
        if abs(v) < 0.04: continue
        end = pos if v > 0 else neg
        for side in (('l', 'r') if '%s' in name else (None,)):
            nm = (name % side) if side else name
            k = float(np.clip(1.0 + ra.normal(0, 0.18), 0.6, 1.4)) if (side and asym) else 1.0
            out.append(('%s/%s-%s.target.gz' % (folder, nm, end), round(min(1.0, abs(v) * k), 3)))
    rm = np.random.default_rng(int(hashlib.md5(('face2:' + p['id']).encode()).hexdigest()[:12], 16))
    for folder, name, neg, pos, mx in (FACE_MORE if p.get('years', 30) >= 15 else ()):
        v = float(np.clip(rm.normal(0, 0.62), -1.0, 1.0)) * mx * (0.75 if fem else 1.0)
        for side in (('l', 'r') if '%s' in name else (None,)):
            if abs(v) >= 0.04: out.append(('%s/%s-%s.target.gz' % (folder, (name % side) if side else name, pos if v > 0 else neg), round(abs(v), 3)))
    if asym:
        sd = 'l' if ra.random() < 0.5 else 'r'
        out.append(('eyes/%s-eye-trans-up.target.gz' % sd, round(float(ra.uniform(0.08, 0.18)), 3)))
        out.append(('eyes/%s-eye-corner2-%s.target.gz' % (sd, 'up' if ra.random() < 0.5 else 'down'), round(float(ra.uniform(0.1, 0.3)), 3)))
        out.append(('cheek/%s-cheek-volume-incr.target.gz' % ('r' if sd == 'l' else 'l'), round(float(ra.uniform(0.05, 0.2)), 3)))
    if fem:          # women are always dressed: a flat nipple keeps the blouse front smooth, as real cloth falls
        out += [('breast/nipple-point-decr.target.gz', 1.0), ('breast/nipple-size-decr.target.gz', 1.0)]
    shape = HEAD_SHAPES[int(rng.integers(len(HEAD_SHAPES)))]
    out.append(('head/%s.target.gz' % shape, round(float(rng.uniform(0.35, 0.8)), 3)))
    merged = {}                                          # one weight per target (the asymmetry may add to one already there)
    for rel, w in out: merged[rel] = round(min(1.0, merged.get(rel, 0.0) + w), 3)
    return list(merged.items())

def apply_face(body, p):
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    root = os.path.join(os.path.dirname(sys.modules[EXT].__file__), 'data', 'targets'); n = 0
    for rel, w in face_targets(p):
        if E('FACE_VARIETY', '1') != '1' and not rel.startswith('breast/'): continue
        fp = os.path.join(root, rel)
        if not os.path.exists(fp): print('face target missing', rel); continue
        TargetService.load_target(body, fp, weight=w); n += 1
    print('face: %d targets' % n)

# ---------------------------------------------------------------- body
def _remove_helpers(body):
    """Bake the MPFB shape keys into the mesh and delete the helper geometry (what the 'Hide helpers' mask hides),
    so body.data.vertices, the evaluated mesh and the vertex groups all agree (wardrobe.py relies on it)."""
    import bpy, bmesh
    if body.data.shape_keys:
        body.shape_key_add(name='bake', from_mix=True)
        ks = body.data.shape_keys.key_blocks
        for k in [k for k in ks if k.name != 'bake']: body.shape_key_remove(k)
        body.shape_key_remove(body.data.shape_keys.key_blocks['bake'])
    gi = body.vertex_groups['body'].index
    keep = np.zeros(len(body.data.vertices), bool)
    for v in body.data.vertices:
        for g in v.groups:
            if g.group == gi and g.weight > 0.5: keep[v.index] = True
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep[v.index]], context='VERTS')
    bm.to_mesh(body.data); bm.free(); body.data.update()
    for m in list(body.modifiers):
        if m.type == 'MASK': body.modifiers.remove(m)
    for g in list(body.vertex_groups):
        if g.name.startswith(('helper-', 'joint-', 'Delete.')) or g.name in ('HelperGeometry', 'JointCubes', 'Mid', 'Left', 'Right'):
            body.vertex_groups.remove(g)
    print('mpfb body verts', len(body.data.vertices))

def stance(pid):
    """Seeded natural standing pose of one character (same id -> same pose): which leg carries the weight, how far the
    hips shift and tilt over it, the shoulders' counter-tilt, a slight turn of the head and small differences between
    the arms.  Kept small: a relaxed stance, not a gesture, so clothes and props still fit."""
    import hashlib
    r = np.random.default_rng(int(hashlib.md5(('pose:' + str(pid)).encode()).hexdigest()[:12], 16))
    return dict(side=1 if r.random() < 0.5 else -1, shift=float(r.uniform(0.014, 0.024)), hip=float(r.uniform(2.0, 3.5)),
                chest=float(r.uniform(1.2, 2.4)), yaw=float(r.uniform(-4.0, 4.0)), tilt=float(r.uniform(-1.5, 1.5)),
                down=(float(r.uniform(-2.5, 2.5)), float(r.uniform(-2.5, 2.5))), elbow=(float(r.uniform(-3, 5)), float(r.uniform(-3, 5))))

def _rot_world(pb, axis, ang, pivot=None):
    import bpy, mathutils
    bpy.context.view_layer.update()
    M = pb.matrix.copy(); hd = (pivot if pivot is not None else M.translation).copy()
    R = mathutils.Matrix.Rotation(math.radians(ang), 4, axis)
    pb.matrix = mathutils.Matrix.Translation(hd) @ R @ mathutils.Matrix.Translation(-hd) @ M

def relaxed_pose(rig, down=26.0, elbow=10.0, shoulder=7.0, pid=None):
    """MPFB's rest pose is an A pose (upper arms ~50 degrees below horizontal): bring the arms a little further down
    along the body, drop the shoulders a little and bend the elbows slightly, with the Rigify FK controls.
    With a character id, also a natural stance (stance()): weight on one leg (the hips shift over it and tilt, the IK
    legs keep the feet planted, so the other knee bends a little), shoulders tilted the other way, head turned a little."""
    import bpy, mathutils
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='POSE')
    st = stance(pid) if pid is not None else None
    chest_roll = 0.0
    if st:
        sd = st['side']
        for s in ('L', 'R'):
            tp = rig.pose.bones.get(f'thigh_parent.{s}')
            if tp is not None and 'IK_Stretch' in tp.keys(): tp['IK_Stretch'] = 0.0        # legs bend, never stretch
        to = rig.pose.bones.get('torso'); hp = rig.pose.bones.get('hips'); ch = rig.pose.bones.get('chest')
        if to is not None:
            bpy.context.view_layer.update()
            to.matrix = mathutils.Matrix.Translation((sd * st['shift'], 0.0, -0.006)) @ to.matrix
        if hp is not None: _rot_world(hp, 'Y', -sd * st['hip'])                        # the hip over the weight leg rises
        if ch is not None: _rot_world(ch, 'Y', sd * st['chest']); chest_roll = sd * st['chest']   # shoulders tilt back the other way
        hb = rig.pose.bones.get('head')
        if hb is not None:
            _rot_world(hb, 'Z', st['yaw']); _rot_world(hb, 'Y', st['tilt'] - 0.5 * chest_roll)
    for s, sx in (('L', 1), ('R', -1)):
        par = rig.pose.bones.get(f'upper_arm_parent.{s}')
        if par is not None and 'IK_FK' in par.keys(): par['IK_FK'] = 1.0       # 1 = FK
        j = 0 if s == 'L' else 1
        dn = down + (st['down'][j] if st else 0.0); el = elbow + (st['elbow'][j] if st else 0.0)
        for bn, ang, ax in ((f'shoulder.{s}', shoulder, 'Y'), (f'upper_arm_fk.{s}', dn, 'Y'), (f'forearm_fk.{s}', el, 'X')):
            pb = rig.pose.bones.get(bn)
            if pb is None: print('pose: no bone', bn); continue
            bpy.context.view_layer.update()
            M = pb.matrix.copy(); hd = M.translation.copy()
            if ax == 'Y':
                a_ = ang * sx - (chest_roll if bn.startswith('upper_arm') else 0.0)      # arms hang plumb whatever the chest does
                R = mathutils.Matrix.Rotation(math.radians(a_), 4, 'Y')     # world Y: lowers the arm towards the body
            else:
                # bend about the elbow axis: perpendicular to the forearm and to the body's forward direction
                fa = (M.to_3x3() @ mathutils.Vector((0, 1, 0))).normalized()
                hinge = fa.cross(mathutils.Vector((0, -1, 0))).normalized()
                R = mathutils.Matrix.Rotation(math.radians(ang), 4, hinge)
            pb.matrix = mathutils.Matrix.Translation(hd) @ R @ mathutils.Matrix.Translation(-hd) @ M
    curl_fingers(rig)
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()
    if st: print('stance', st)

FINGER_CURL = {'index': (10, 16, 10), 'middle': (13, 19, 12), 'ring': (16, 22, 14), 'pinky': (19, 25, 16)}

def curl_fingers(rig, k=1.0):
    """Relaxed hands: fingers bend a little more from index to little finger, the thumb a little towards the palm
    (a flat, spread hand looks like a mannequin).  Rotates the Rigify finger controls about their own X axis."""
    import mathutils
    n = 0
    for s in ('L', 'R'):
        for f, angs in FINGER_CURL.items():
            for i, a in enumerate(angs):
                pb = rig.pose.bones.get('f_%s.%02d.%s' % (f, i + 1, s)) or (rig.pose.bones.get('ORG-f_%s.%02d.%s' % (f, i + 1, s)) if i == 0 else None)
                if pb is None: continue
                pb.rotation_mode = 'XYZ'; pb.rotation_euler = mathutils.Euler((math.radians(a * k), 0, 0)); n += 1
        for i, a in enumerate((0, 8, 8)):
            pb = rig.pose.bones.get('thumb.%02d.%s' % (i + 1, s))
            if pb is not None and a: pb.rotation_mode = 'XYZ'; pb.rotation_euler = mathutils.Euler((math.radians(a * k), 0, 0)); n += 1
    print('fingers: %d controls bent' % n)

def _neck_like_charmorph(meta, above=0.035):
    """MPFB's rigify.human starts the neck (spine.004) about 11 cm below the shoulder joints, CharMorph's a little above
    them.  wardrobe.py places necklines, necklaces and the shoulder cloth from that joint, so move it up along the neck
    bone to `above` m over the shoulder joints (rest pose only; the loaded weights are unchanged)."""
    import bpy
    bpy.ops.object.select_all(action='DESELECT'); meta.select_set(True); bpy.context.view_layer.objects.active = meta
    bpy.ops.object.mode_set(mode='EDIT')
    eb = meta.data.edit_bones
    s3, s4, ua = eb.get('spine.003'), eb.get('spine.004'), eb.get('upper_arm.L')
    if s3 and s4 and ua:
        z = ua.head.z + above
        h, t = s4.head.copy(), s4.tail.copy()
        if h.z < z < t.z - 0.03:
            q = h + (t - h) * ((z - h.z) / (t.z - h.z))
            s3.tail = q; s4.head = q
            print('neck joint moved up %.3f m' % (q.z - h.z))
        else: print('neck joint left (spine.004 %.3f..%.3f, target %.3f)' % (h.z, t.z, z))
    bpy.ops.object.mode_set(mode='OBJECT')

def _child_size(body, height=1.62):
    """A child's body (its own proportions) brought to a grown person's height while it is dressed: the clothes, the hair
    and the face work (lib_outfit, lib_scene) are in metres for grown bodies.  char_build scales it to the roster height."""
    me = body.data; N = 13380                            # the base mesh's own vertices; the rest are helpers round it
    n = len(me.vertices); co = np.zeros(n * 3, np.float32)
    dep = body.evaluated_get(__import__('bpy').context.evaluated_depsgraph_get()).data
    dep.vertices.foreach_get('co', co); z = co.reshape(-1, 3)[:N, 2]; k = height / float(z.max() - z.min())
    blocks = [me.vertices] + ([b.data for b in me.shape_keys.key_blocks] if me.shape_keys else [])
    for b in blocks:
        b.foreach_get('co', co); co *= k; b.foreach_set('co', co)
    me.update(); print('child body: x %.3f while it is dressed' % k)

def make_body(p):
    import bpy
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    enable_mpfb()
    from bl_ext.user_default.mpfb.services.humanservice import HumanService
    from bl_ext.user_default.mpfb.services.rigservice import RigService
    from bl_ext.user_default.mpfb.services.targetservice import TargetService
    MH = makehuman_data()
    mi = TargetService.get_default_macro_info_dict()
    mm = macros(p); mi.update({k: v for k, v in mm.items() if k != 'race'}); mi['race'] = mm['race']
    print('MPFB macros', mm)
    body = HumanService.create_human(macro_detail_dict=mi)
    body['body_backend'] = 'mpfb'
    apply_face(body, p)                                  # FACE_VARIETY=0 keeps the default face
    if p.get('years', 30) < 15: _child_size(body)
    HumanService.set_character_skin(os.path.join(MH, 'skins', 'default.mhmat'), body, skin_type='LAYERED')
    meta = HumanService.add_builtin_rig(body, 'rigify.human')
    _neck_like_charmorph(meta)
    rig = RigService.generate_rigify_rig(meta, meta_rig_action='delete')
    eyes = HumanService.add_mhclo_asset(os.path.join(MH, 'eyes', 'high-poly', 'high-poly.mhclo'), body, asset_type='Eyes',
                                        subdiv_levels=1, material_type='PROCEDURAL_EYES')
    _remove_helpers(body)
    on = p['model']
    body.name = on; body.data.name = on; rig.name = on + '_rig'; rig.data.name = on + '_rig'
    eyes.name = on + '_eyes'
    for o in bpy.data.objects:
        if o.name.startswith('WGT-'): o.hide_render = True; o.hide_viewport = True
    for m in body.modifiers:
        if m.type == 'ARMATURE': m.object = rig
    sub = body.modifiers.new('subdiv', 'SUBSURF'); sub.levels = 0; sub.render_levels = 1    # render only, like CharMorph's 'RO'
    relaxed_pose(rig, pid=p['id'] if E('NATURAL_POSE', '1') == '1' else None)
    import lib_scene as L
    import hashlib
    if E('REAL_SKIN', '1') == '1':          # procedural real skin (lib_scene.real_skin_mpfb); REAL_SKIN=0: MPFB's own layered skin
        L.real_skin_mpfb(body, p['skin'], female=p['female'], years=p.get('years', 30.0), beard=p.get('beard', 'none'),
                         seed=int(hashlib.md5(('skin:' + p['id']).encode()).hexdigest()[:8], 16))
    else: L.tune_skin_mpfb(body, p['skin'])
    L.fix_eyes_mpfb()
    L.scalp_group_mpfb(body, rig, 'hair_Caucasian', cid=p['id'], years=p.get('years', 30.0), female=p['female'])
    L.eyebrows(body, color=p.get('hair_col'), thin=0.75 if p['female'] else 1.0, rig=rig, female=p['female'],
               grey=min(0.85, p.get('grey', 0.0) ** 1.5 * 0.9), seed=int(hashlib.md5(('brow:' + p['id']).encode()).hexdigest()[:8], 16) % 100000)
    if p['female'] and p['head'] == 'own':
        seed = int(hashlib.md5(('hair:' + p['id']).encode()).hexdigest()[:8], 16)
        L.long_hair(body, rig, kind=p.get('long_hair') or 'bun', grey=p.get('grey', 0.0), flowers=p.get('flowers', False),
                    seed=seed, length=p.get('hair_len'), curl=p.get('curl', 0.0))
    bpy.context.view_layer.objects.active = body
    print('mpfb body ready %.1fs' % (time.time() - t0))
    return body, rig
