"""Extras: more realistic townspeople for the street.  Each extra is one of the character models in other clothes, turned
into a still figure (no skeleton, no hair strands), so many of them cost little memory.  make_all() must run first: it
opens the character files one after another.  place() then puts the finished figures into the scene."""
import bpy, os, math
import lib_scene as L, lib_outfit as O, wardrobe as Wd
ROOT = os.path.dirname(os.path.abspath(__file__))
PLAIN = ((0.30, 0.20, 0.10), (0.40, 0.28, 0.14)); RED = ((0.20, 0.02, 0.015), (0.50, 0.28, 0.05))
TOWN = {
    'farmer': dict(dhoti=(0.46, 0.40, 0.29), border=None, sash=(0.30, 0.22, 0.12), utt=None, metal=None, bracer=None, belt=False, necklace=False, gear=None, hem=0.46),
    'porter': dict(dhoti=(0.30, 0.21, 0.11), border=None, sash=(0.42, 0.36, 0.26), utt=None, metal=None, bracer=None, belt=False, necklace=False, gear=None, hem=0.50),
    'merchant': dict(dhoti=(0.60, 0.53, 0.38), border=RED, sash=(0.42, 0.10, 0.02), utt=(0.45, 0.11, 0.02), uttw=0.08, metal=None, bracer=None, belt=False, necklace=True, bead=True, gear=None, hem=0.22),
    'merchant2': dict(dhoti=(0.50, 0.30, 0.06), border=PLAIN, sash=(0.10, 0.12, 0.28), utt=(0.58, 0.53, 0.42), uttw=0.08, metal=None, bracer=None, belt=False, necklace=True, bead=True, gear=None, hem=0.24),
    'townsman': dict(dhoti=(0.56, 0.50, 0.38), border=PLAIN, sash=(0.50, 0.22, 0.03), utt=(0.52, 0.25, 0.04), uttw=0.07, metal=None, bracer=None, belt=False, necklace=False, gear=None, hem=0.32),
    'townsman2': dict(dhoti=(0.40, 0.14, 0.04), border=PLAIN, sash=(0.55, 0.48, 0.34), utt=(0.55, 0.50, 0.40), uttw=0.07, metal=None, bracer=None, belt=False, necklace=False, gear=None, hem=0.36),
}
EXTRAS = {   # name: (character file, skin colour, style, turban colour)
    'farmer_a': ('guard.blend', (0.24, 0.10, 0.052), 'farmer', (0.55, 0.50, 0.42)),
    'merchant_a': ('minister.blend', (0.33, 0.145, 0.08), 'merchant', (0.50, 0.30, 0.04)),
    'townsman_a': ('guru.blend', (0.29, 0.125, 0.065), 'townsman', (0.42, 0.10, 0.02)),
    'porter_a': ('prince.blend', (0.25, 0.105, 0.055), 'porter', (0.50, 0.46, 0.38)),
    'guard_b': ('guard.blend', (0.27, 0.115, 0.06), 'guard', (0.30, 0.03, 0.03)),
    'merchant_b': ('guru.blend', (0.32, 0.14, 0.075), 'merchant2', (0.10, 0.12, 0.30)),
    'townsman_b': ('minister.blend', (0.26, 0.11, 0.058), 'farmer', (0.50, 0.20, 0.03)),
    'townsman_c': ('heroB.blend', (0.28, 0.12, 0.062), 'townsman2', (0.56, 0.52, 0.44)),
}

def make(name, cache):
    path = os.path.join(cache, name + '.blend')
    if os.path.exists(path): return path
    src, skin, style, tcol = EXTRAS[name]; Wd.STYLES.update(TOWN)
    bpy.ops.wm.open_mainfile(filepath=ROOT + '/chars/' + src); body = bpy.data.objects['mb_male']; rig = bpy.data.objects['mb_male_rig']
    Wd.build(body, rig, dict(src=src, skin=skin, style=style, head='turban', beard='none', turban_col=tcol))
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        for m in list(ob.modifiers):
            if m.type == 'PARTICLE_SYSTEM': ob.modifiers.remove(m)
            elif m.type == 'SUBSURF': m.levels = min(m.render_levels, 1)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
    root = bpy.data.objects.new('X_' + name, None); root['is_root'] = True; out = {root}
    for ob in list(bpy.context.scene.objects):
        if ob.type != 'MESH' or ob.hide_render or ob.name.startswith('WGT-'): continue
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg); me.name = 'x_%s_%s' % (name, ob.name)
        nb = bpy.data.objects.new(me.name, me); nb.matrix_world = ob.matrix_world.copy(); nb.parent = root; out.add(nb)
    os.makedirs(cache, exist_ok=True); bpy.data.libraries.write(path, out, path_remap='ABSOLUTE', compress=True)
    print('EXTRA made', name, len(out) - 1, 'parts, %.1f MB' % (os.path.getsize(path) / 1e6))
    return path

def make_all(names, cache):
    for n in names: make(n, cache)

_ROOTS = {}
def place(name, x, y, rot, cache, z=0.07):
    """Puts one figure into the scene; later uses of the same figure share its meshes."""
    sc = bpy.context.scene
    if name not in _ROOTS:
        with bpy.data.libraries.load(os.path.join(cache, name + '.blend'), link=False) as (src, dst): dst.objects = list(src.objects)
        for o in dst.objects: sc.collection.objects.link(o)
        root = next(o for o in dst.objects if o.type == 'EMPTY'); _ROOTS[name] = (root, [o for o in dst.objects if o is not root])
    else:
        r0, kids = _ROOTS[name]; root = r0.copy(); sc.collection.objects.link(root)
        for k in kids:
            c = k.copy(); sc.collection.objects.link(c); c.parent = root; c.matrix_parent_inverse = k.matrix_parent_inverse.copy()
    root.location = (x, y, z); root.rotation_euler = (0, 0, math.radians(rot))
    return root
