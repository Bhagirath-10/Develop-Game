"""Renders the exported GAME files of world tiles (what the engine / browser preview get, not the Blender build scene):
<id>_terrain.glb with its PBR ground layers, <id>_static.glb with its PBR materials and COLOR_0 shading, and the trees of
<id>_placements.json, in Cycles with a plain game-like light (sun + sky, no depth of field).

    python pipeline/pbr_view.py OUT=<jpg> TILES=t_07_09,t_08_09,t_09_09 CAM=x,y,z TGT=x,y,z [LENS=28] [DIR=pipeline/out/world]
                                [TEX=<textures dir>] [OLD=1] [SPP=48] [W=1600] [H=900]
CAM / TGT: world metres (x east, y north, z above the water line; z of '~1.7' = 1.7 m above the ground there).
OLD=1: tiles exported before the PBR export (no textures): flat colours (baseColorFactor x COLOR_0) and the ground
coloured per grid point the way the browser preview did (preview/build_assets.ground_colours) - the 'before' look.
(Blender as a Python module: /home/user/bl/venv/bin/python, or any Blender 4.2.)"""
import math, os, sys, json
ROOT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ROOT)
import numpy as np
import bpy, mathutils
import tile_export as TX, tile_build as TB
A = dict(a.split('=', 1) for a in sys.argv[1:] if '=' in a); E = lambda k, d=None: A.get(k, os.environ.get(k, d))
DIR = E('DIR', os.path.join(ROOT, 'out', 'world')); TEX = E('TEX', os.path.join(DIR, 'textures')); OLD = E('OLD', '0') == '1'
_IMG = {}
def image(path, cs):
    if path not in _IMG:
        im = bpy.data.images.load(path, check_existing=True); im.colorspace_settings.name = cs; _IMG[path] = im
    return _IMG[path]

def tex_path(uri):
    return os.path.join(TEX, os.path.basename(uri))

def pbr_nodes(nt, mdef, J, uvname, colattr, alpha_attr=False):
    """Principled BSDF set up from a glTF material (textures by uri): base = texture x factor x COLOR_0; ORM: R occlusion
    (into the base colour a little), G roughness; tangent-space normal map on uvname.  Returns the BSDF node."""
    N = nt.nodes; L = nt.links; pr = N.new('ShaderNodeBsdfPrincipled'); pm = mdef.get('pbrMetallicRoughness', {})
    fac = pm.get('baseColorFactor', [1, 1, 1, 1]); ca = N.new('ShaderNodeVertexColor'); ca.layer_name = colattr
    uv = N.new('ShaderNodeUVMap'); uv.uv_map = uvname
    def tex(info, cs):
        t = N.new('ShaderNodeTexImage'); t.image = image(tex_path(J['images'][J['textures'][info['index']]['source']]['uri']), cs); t.interpolation = 'Cubic'
        L.new(uv.outputs['UV'], t.inputs['Vector']); return t
    mul = N.new('ShaderNodeMixRGB'); mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1.0; L.new(ca.outputs['Color'], mul.inputs[2])
    alpha = None
    if 'baseColorTexture' in pm:
        bt = tex(pm['baseColorTexture'], 'sRGB'); L.new(bt.outputs['Color'], mul.inputs[1]); alpha = bt.outputs['Alpha']
    else: mul.inputs[1].default_value = tuple(fac[:3]) + (1,)
    last = mul.outputs[0]
    if 'metallicRoughnessTexture' in pm:
        ot = tex(pm['metallicRoughnessTexture'], 'Non-Color'); sp = N.new('ShaderNodeSeparateColor'); L.new(ot.outputs['Color'], sp.inputs[0])
        L.new(sp.outputs[1], pr.inputs['Roughness'])
        ao = N.new('ShaderNodeMixRGB'); ao.blend_type = 'MULTIPLY'; ao.inputs[0].default_value = 0.5; L.new(last, ao.inputs[1]); L.new(sp.outputs[0], ao.inputs[2]); last = ao.outputs[0]
    else: pr.inputs['Roughness'].default_value = pm.get('roughnessFactor', 0.9)
    pr.inputs['Metallic'].default_value = pm.get('metallicFactor', 0.0)
    L.new(last, pr.inputs['Base Color'])
    if 'normalTexture' in mdef:
        nt_ = tex(mdef['normalTexture'], 'Non-Color'); nm = N.new('ShaderNodeNormalMap'); nm.uv_map = uvname; L.new(nt_.outputs['Color'], nm.inputs['Color']); L.new(nm.outputs[0], pr.inputs['Normal'])
    if alpha_attr:
        a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; L.new(ca.outputs['Alpha'], a.inputs[0])
        if alpha is not None and mdef.get('alphaMode') == 'BLEND' and 'ground_grass' in str(mdef.get('extras', {}).get('pbr')): L.new(alpha, a.inputs[1])
        else: a.inputs[1].default_value = 1.0
        return pr, a.outputs[0]
    return pr, None

def mesh_from(name, P, I, smooth=False, N_=None):
    Pb = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)
    me = bpy.data.meshes.new(name); T = np.asarray(I, dtype=np.int64).reshape(-1, 3)
    me.vertices.add(len(Pb)); me.vertices.foreach_set('co', Pb.astype(np.float32).reshape(-1))
    me.loops.add(len(T) * 3); me.loops.foreach_set('vertex_index', T.reshape(-1).astype(np.int32))
    me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(0, len(T) * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(len(T), 3, np.int32))
    me.update(); me.validate(clean_customdata=False)
    me.polygons.foreach_set('use_smooth', np.full(len(T), smooth, bool))
    return me, T

def add_uv(me, T, UV, name):
    uvl = me.uv_layers.new(name=name); uv = np.asarray(UV, dtype=np.float64)[T.reshape(-1)]; uv[:, 1] = 1.0 - uv[:, 1]
    uvl.data.foreach_set('uv', uv.astype(np.float32).reshape(-1))

def add_col(me, C, name):
    C = np.asarray(C, dtype=np.float64)
    if C.shape[1] == 3: C = np.concatenate([C, np.ones((len(C), 1))], 1)
    a = me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT')
    lin = C.copy(); a.data.foreach_set('color', lin.astype(np.float32).reshape(-1))

def link(me, name, off):
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.location = (off[0], off[1], 0); return o

def load_static(path, off):
    J, prims = TX.read_glb(path); mats = {}
    for k, p in enumerate(prims):
        if p['extras'].get('group') == 'reeds' and False: continue
        mi = None; mdef = {}
        for m_ in J.get('materials', []):
            if m_['name'] == p['material']: mdef = m_; break
        smooth = 'NORMAL' in p['attrs']
        me, T = mesh_from('st_%d' % k, p['attrs']['POSITION'], p['indices'], smooth)
        add_uv(me, T, p['attrs'].get('TEXCOORD_0', np.zeros((len(p['attrs']['POSITION']), 2))), 'UVMap')
        add_col(me, p['attrs'].get('COLOR_0', np.ones((len(p['attrs']['POSITION']), 4)))[:, :4], 'Col')
        key = p['material']
        if key not in mats:
            m = bpy.data.materials.new('m_' + key); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF'])
            if key == 'water':
                pr = nt.nodes.new('ShaderNodeBsdfPrincipled'); pr.inputs['Base Color'].default_value = (0.03, 0.045, 0.036, 1); pr.inputs['Roughness'].default_value = 0.05
            else: pr, _ = pbr_nodes(nt, mdef, J, 'UVMap', 'Col')
            nt.links.new(pr.outputs[0], nt.nodes['Material Output'].inputs['Surface']); mats[key] = m
        me.materials.append(mats[key]); link(me, 'st_%s_%d' % (key, k), off)

def load_terrain(path, off, tid):
    J, prims = TX.read_glb(path); base = prims[0]
    me, T = mesh_from('ter_' + tid, base['attrs']['POSITION'], base['indices'], True)
    m = bpy.data.materials.new('ter_' + tid); m.use_nodes = True; nt = m.node_tree; nt.nodes.remove(nt.nodes['Principled BSDF']); last = None
    if OLD or 'TEXCOORD_0' not in base['attrs']:                                      # before: ground colour per grid point (browser preview)
        import types
        sys.path.insert(0, os.path.join(os.path.dirname(ROOT), 'preview'))
        W = TB.load_world(); t = TB.tile_by_id(W, tid); n = int(round(math.sqrt(len(base['attrs']['POSITION']))))
        import importlib.util
        spec = importlib.util.spec_from_file_location('build_assets', os.path.join(os.path.dirname(ROOT), 'preview', 'build_assets.py')); BA = importlib.util.module_from_spec(spec); spec.loader.exec_module(BA)
        G = BA.ground_colours(W, t, n, 1000.0 / (n - 1)).reshape(-1, 3) / 255.0; G = np.where(G <= 0.04045, G / 12.92, ((G + 0.055) / 1.055) ** 2.4)
        P = base['attrs']['POSITION']; step = 1000.0 / (n - 1); i = np.clip(np.round(P[:, 0] / step).astype(int), 0, n - 1); j = np.clip(np.round(-P[:, 2] / step).astype(int), 0, n - 1)
        add_col(me, G[j * n + i], 'Col'); pr = nt.nodes.new('ShaderNodeBsdfPrincipled'); pr.inputs['Roughness'].default_value = 0.95
        ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; nt.links.new(ca.outputs['Color'], pr.inputs['Base Color']); last = pr.outputs[0]
    else:
        for k, p in enumerate(prims):
            mdef = J['materials'][[q['name'] for q in J['materials']].index(p['material'])]
            add_uv(me, T, p['attrs']['TEXCOORD_0'], 'uv%d' % k); add_col(me, p['attrs']['COLOR_0'], 'col%d' % k)
            pr, a = pbr_nodes(nt, mdef, J, 'uv%d' % k, 'col%d' % k, alpha_attr=k > 0)
            if last is None: last = pr.outputs[0]
            else:
                mx = nt.nodes.new('ShaderNodeMixShader'); nt.links.new(a, mx.inputs[0]); nt.links.new(last, mx.inputs[1]); nt.links.new(pr.outputs[0], mx.inputs[2]); last = mx.outputs[0]
    nt.links.new(last, nt.nodes['Material Output'].inputs['Surface']); me.materials.append(m); return link(me, 'ter_' + tid, off)

def main():
    import lib_scene as LS, real as RL
    bpy.ops.wm.read_factory_settings(use_empty=True)
    W = TB.load_world(); tiles = E('TILES', 't_08_09').split(',')
    sc = LS.setup_cycles(spp=int(E('SPP', '48')), w=int(E('W', '1600')), h=int(E('H', '900')))
    sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 2
    hts = {}
    for tid in tiles:
        t = TB.tile_by_id(W, tid); off = (float(t['x']) * 1000.0, float(t['y']) * 1000.0); d = os.path.join(DIR, tid)
        ter = load_terrain(os.path.join(d, tid + '_terrain.glb'), off, tid); hts[tid] = (ter, off)
        load_static(os.path.join(d, tid + '_static.glb'), off)
        pl = json.load(open(os.path.join(d, tid + '_placements.json')))
        for tr in pl.get('trees', []): RL.put_tree(off[0] + tr['pos'][0], off[1] + tr['pos'][1], 0.62 * tr['size'], tr['model'], tr['rot'], z=tr['z'] - 0.1)
    bpy.context.view_layer.update()
    def ground(x, y):
        for ter, off in hts.values():
            if off[0] <= x < off[0] + 1000 and off[1] <= y < off[1] + 1000:
                ok, loc, *_ = ter.ray_cast(mathutils.Vector((x - off[0], y - off[1], 1000)), mathutils.Vector((0, 0, -1)))
                if ok: return loc.z
        return 0.0
    def pt(s):
        x, y, z = s.split(','); x, y = float(x), float(y)
        z = ground(x, y) + float(z[1:]) if z.startswith('~') else float(z); return (x, y, z)
    cam = LS.camera(pt(E('CAM')), pt(E('TGT')), lens=float(E('LENS', '28'))); cam.data.clip_end = 6000; cam.data.clip_start = 0.1
    RL.sky_hdri(az=float(E('AZ', '235')) + 180.0, strength=float(E('SKY', '1.0')))           # (its sun then sits where the sun lamp is)
    sc.view_settings.exposure = float(E('EXP', '-0.5'))
    d = bpy.data.lights.new('Sun', 'SUN'); d.energy = float(E('SUN', '5.0')); d.angle = math.radians(1.2); o = bpy.data.objects.new('Sun', d); sc.collection.objects.link(o)
    el, az = math.radians(float(E('ELEV', '38'))), math.radians(float(E('AZ', '235')))
    vv = mathutils.Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))); o.rotation_euler = vv.to_track_quat('Z', 'Y').to_euler()
    mist = float(E('AIR', '0'))
    if mist > 0:                                                                      # distance haze, as games do
        w = sc.world; nt = w.node_tree; vs = nt.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = mist; vs.inputs['Color'].default_value = (0.85, 0.88, 0.95, 1)
        nt.links.new(vs.outputs[0], nt.nodes['World Output'].inputs['Volume'])
    sc.render.filepath = E('OUT'); bpy.ops.render.render(write_still=True); print('RENDER OK', E('OUT'), flush=True)

if __name__ == '__main__':
    main(); sys.stdout.flush(); os._exit(0)
