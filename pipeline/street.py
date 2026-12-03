"""Street-level play shot inside the city: hero seen from behind on the royal road, townspeople, market stalls, palace ahead."""
import sys, os, bpy, math, mathutils
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
import lib_scene as L, lib_outfit as O, wardrobe as Wd, city
E = os.environ.get
def fl(k, d): return [float(x) for x in E(k, d).split(',')]
CAST = [  # name, style, head, beard, x, y, rot(deg; 0 faces south, 180 faces north)
    ('hero', 'warrior', 'short', None, 0.3, -38.0, 172),
    ('guard', None, None, None, -2.9, -31.0, -25),
    ('guru', None, None, None, 2.7, -27.5, -80),
    ('queen', None, None, None, -1.2, -22.0, 10),
    ('prince', 'royal', None, None, 1.4, -15.0, 185),
    ('minister', None, None, None, -3.3, -12.0, 95),
]
XTRA = [  # extra townspeople: figure, x, y, rot
    ('merchant_a', 3.3, -37.2, 100), ('townsman_c', -0.9, -31.5, 175), ('farmer_a', 2.6, -33.4, 150), ('guard_b', -4.1, -27.0, 0), ('guard_b', 4.1, -27.0, 0),
    ('townsman_a', -1.6, -26.6, 170), ('porter_a', 0.9, -24.5, 30), ('merchant_a', -3.2, -25.0, -90), ('merchant_b', -3.0, -20.5, 60), ('townsman_b', 1.8, -19.5, 200),
    ('farmer_a', -1.8, -17.0, 20), ('merchant_b', 3.0, -16.5, -100), ('townsman_c', 1.2, -12.2, 185), ('townsman_b', -0.6, -9.5, 0), ('townsman_a', 2.2, -9.0, -10),
    ('porter_a', -2.2, -6.0, 200), ('guard_b', -4.4, 2.5, 0), ('guard_b', 4.4, 2.5, 0), ('townsman_c', 0.4, -2.0, 170), ('farmer_a', 1.6, 4.0, 190),
]
NX = int(E('NEXTRA', str(len(XTRA)))); XC = ROOT + '/out/extras'
if NX > 0:
    import extras
    extras.make_all(sorted(set(x[0] for x in XTRA[:NX])), XC)
n = int(E('NCAST', '6')); first = True
if n == 0: bpy.ops.wm.read_factory_settings(use_empty=True)
for (who, style, head, beard, x, y, rot) in CAST[:n]:
    spec = Wd.CHARS[who]; on = spec.get('obj', 'mb_male')
    if not os.path.exists(ROOT + '/chars/' + spec['src']):
        print('SKIP (no character file)', who); continue
    if first:
        bpy.ops.wm.open_mainfile(filepath=ROOT + '/chars/' + spec['src']); body = bpy.data.objects[on]; rig = bpy.data.objects[on + '_rig']; first = False
    else:
        before = set(bpy.data.objects)
        with bpy.data.libraries.load(ROOT + '/chars/' + spec['src'], link=False) as (src, dst): dst.objects = [k for k in src.objects if k in (on, on + '_rig')]
        new = [o for o in bpy.data.objects if o not in before]
        for o in new: bpy.context.scene.collection.objects.link(o)
        body = next(o for o in new if o.type == 'MESH'); rig = next(o for o in new if o.type == 'ARMATURE'); bpy.context.view_layer.update()
    Wd.build(body, rig, spec, style=style, head_kind=head, beard=beard)
    K = float(E('HAIRK', '0.4'))
    for ps in body.particle_systems:
        st = ps.settings; st.rendered_child_count = max(3, int(st.rendered_child_count * K)); st.render_step = min(st.render_step, 4)
        st.root_radius *= 1.0 / math.sqrt(K); st.tip_radius *= 1.0 / math.sqrt(K)
    if who != 'hero':
        for ob in bpy.data.objects:
            if ob.parent is None and ob.type == 'MESH':
                for m in ob.modifiers:
                    if m.type == 'SUBSURF': m.render_levels = min(m.render_levels, 1)
    r = O.root_all('Root_' + who); r.location = (x, y, 0.07); r.rotation_euler = (0, 0, math.radians(rot)); bpy.context.view_layer.update(); print('CAST', who)
REAL = E('REAL', '1') == '1'
for (xn, xx, xy, xr) in XTRA[:NX]: extras.place(xn, xx, xy, xr, XC)
for im in bpy.data.images:          # the character files name their skin textures by a path of the computer they were made on
    if im.source == 'FILE' and 'CharMorph-db/' in im.filepath:
        im.filepath = ROOT + '/chars/db/' + im.filepath.split('CharMorph-db/')[1]; im.reload()
    if im.source == 'FILE' and not im.packed_file and not os.path.exists(bpy.path.abspath(im.filepath)):
        raise SystemExit('texture file is missing: ' + im.filepath)
obs, gates = city.build(people=True, quiet_box=(-45, -95, 45, 40), real=REAL)
sc = L.setup_cycles(spp=int(E('SPP', '32')), w=int(E('W', '960')), h=int(E('H', '540')))
el = math.radians(float(E('ELEV', '30'))); a = math.radians(float(E('AZ', '238')))
s = L.sky(elev=float(E('ELEV', '30')), rot=0, strength=float(E('SKY', '0.6')), sun_int=0.0); s.sun_disc = False; s.sun_rotation = a
d = bpy.data.lights.new('Sun', 'SUN'); d.energy = float(E('SUN', '6')); d.angle = math.radians(1.5)
o = bpy.data.objects.new('Sun', d); sc.collection.objects.link(o)
v = mathutils.Vector((math.sin(a) * math.cos(el), math.cos(a) * math.cos(el), math.sin(el))); o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
d.use_nodes = True; nt = d.node_tree; bb = nt.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = float(E('KELVIN', '4800')); nt.links.new(bb.outputs[0], nt.nodes['Emission'].inputs['Color'])
if REAL and E('HDRI', '1') == '1':
    import real as RL
    RL.sky_hdri(az=float(E('AZ', '238')), strength=float(E('SKY', '0.6')))
cam = fl('CAM', '1.7,-44.6,1.75'); tgt = fl('TGT', '-0.4,10,3.2')
L.camera(tuple(cam), tuple(tgt), lens=float(E('LENS', '38')), fstop=float(E('FS', '2.8')), focus=float(E('FOC', '6.8')))
sc.camera.data.clip_end = 6000
air = float(E('AIR', '0.0008'))
if air > 0: L.atmosphere(air, 0.6, lo=(-3000, -3000, -5), hi=(3000, 3000, 150))
L.post(); sc.view_settings.exposure = float(E('EXP', '0.2'))
sc.view_settings.look = E('LOOK', 'AgX - High Contrast')
sc.render.filepath = E('OUT', ROOT + '/out/street_test.jpg')
bpy.ops.render.render(write_still=True); print('RENDER OK')
