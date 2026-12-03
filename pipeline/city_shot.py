import sys, os, bpy, math
ROOT = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, ROOT)
import lib_scene as L, city
E = os.environ.get
def fl(k, d): return [float(x) for x in E(k, d).split(',')]
bpy.ops.wm.read_factory_settings(use_empty=True)
REAL = E('REAL', '1') == '1'
obs, gates = city.build(people=E('PEOPLE', '1') == '1', real=REAL)
sc = L.setup_cycles(spp=int(E('SPP', '24')), w=int(E('W', '960')), h=int(E('H', '540')))
s = L.sky(elev=float(E('ELEV', '16')), rot=0, strength=float(E('SKY', '0.35')), sun_int=0.0); s.sun_disc = False
az = float(E('AZ', '250'))      # compass-like: direction the light comes FROM, degrees from +Y clockwise
d = bpy.data.lights.new('Sun', 'SUN'); d.energy = float(E('SUN', '4.5')); d.angle = math.radians(1.5)
o = bpy.data.objects.new('Sun', d); sc.collection.objects.link(o)
el = math.radians(float(E('ELEV', '16'))); a = math.radians(az)
import mathutils
v = mathutils.Vector((math.sin(a) * math.cos(el), math.cos(a) * math.cos(el), math.sin(el)))   # towards the sun
o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
d.use_nodes = True; nt = d.node_tree; bb = nt.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = float(E('KELVIN', '4300')); nt.links.new(bb.outputs[0], nt.nodes['Emission'].inputs['Color'])
s.sun_rotation = a
if E('HDRI', '1') == '1':
    import real as RL
    RL.sky_hdri(az=az, strength=float(E('SKY', '0.35')))
if E('ORTHO'):
    cd = bpy.data.cameras.new('C'); cd.type = 'ORTHO'; cd.ortho_scale = float(E('ORTHO')); cam = bpy.data.objects.new('C', cd); sc.collection.objects.link(cam)
    c = fl('TGT', '60,0,0'); cam.location = (c[0], c[1], 900); cam.rotation_euler = (0, 0, 0); cd.clip_end = 3000; sc.camera = cam
else:
    cam = L.camera(tuple(fl('CAM', '-560,-470,210')), tuple(fl('TGT', '30,10,0')), lens=float(E('LENS', '35')), fstop=float(E('FS', '0')) or None)
    sc.camera.data.clip_end = 40000
air = float(E('AIR', '0.0009'))
if air > 0: L.atmosphere(air, 0.5, lo=(-13000, -13000, -5), hi=(13000, 13000, float(E('AIRH', '260'))))
L.post(glare=E('ORTHO') is None, vignette=0.0 if E('ORTHO') else 0.3)
sc.view_settings.exposure = float(E('EXP', '0.0'))
sc.view_settings.look = E('LOOK', 'AgX - High Contrast')
sc.render.filepath = E('OUT', ROOT + '/out/city_test.jpg')
if E('SAVE'): bpy.ops.wm.save_as_mainfile(filepath=E('SAVE'))
bpy.ops.render.render(write_still=True)
print('RENDER OK')
