"""Collects the built world tiles and characters from pipeline/out/ into preview/site/assets/ for the browser preview.

    python3 preview/build_assets.py            (plain Python 3 with numpy and Pillow; no Blender needed)

What it writes (all under preview/site/assets/):
  manifest.json                 tiles (grid x, y, files, counts), characters (glb, name), start point, origin rule
  tiles/<id>/<id>_terrain.glb   the ground mesh, copied as built
  tiles/<id>/<id>_placements.json   copied as built
  tiles/<id>/<id>_static.glb    walls, gates, palace, houses, huts, roads, river water and fields of the tile (page format,
                                absolute vertex colours, no textures)
  tiles/<id>/<id>_static_pbr.glb  the same with real surfaces (manifest: static_pbr): per material POSITION, TEXCOORD_0,
                                COLOR_0 (palette / texture mean x baked corner shading) and the glTF PBR material of the
                                export (base colour, normal, ORM textures of the shared sets, ../textures/<set>_*.jpg), so
                                three.js GLTFLoader makes MeshStandardMaterial with map, normalMap, roughnessMap, aoMap
  tiles/textures/*              the shared PBR texture sets (pipeline/pbr_lib.py; from pipeline/out/world/textures, scaled to
                                PBR_PREVIEW_PX = 512 px for software WebGL;
                                made there if missing): every tile's glb points at ../textures/, as in pipeline/out/world
  tiles/<id>/<id>_ground.bin    ground colour of every terrain grid point (RGB bytes, sRGB)
  chars/<id>/<id>.glb + portrait
  tex/*.jpg                     small grey photo textures (plaster, wood, sand, wool, straw)

Where the static mesh comes from: tile_build.py exports <id>_static.glb (pipeline/tile_export.py: every built mesh,
merged per material, set on the ground, river ribbons cut at the tile edge).  This script reads it and rewrites it in
the page's format: absolute vertex colours (baseColorFactor x COLOR_0) in 16 bits, corners welded again (the page
shades flat itself), one mesh per material, reeds left out (the page would walk into them as solid).
Fallback for tiles built before that export: run the SAME layout code (tile_build.settlement_plan and the city.py
builders, with the same seeds, the river as world_shape.ribbon) without Blender, set on the ground the way
tile_build.py does (bilinear height of the terrain grid)."""
import base64, json, math, os, random, shutil, struct, sys, time, types

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(HERE)
PIPE = os.path.join(REPO, 'pipeline'); OUT = os.path.join(PIPE, 'out')
SITE = os.path.join(HERE, 'site'); ASSETS = os.path.join(SITE, 'assets')
sys.path.insert(0, PIPE)

import numpy as np

# city.py imports bpy and bmesh at the top, but the builders we call only do maths.  Give it empty stand-ins.
for _name in ('bpy', 'bmesh'):
    if _name not in sys.modules: sys.modules[_name] = types.ModuleType(_name)
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hide_skin             # the skin under a blouse is left out of the page's copy
import tile_build as TB      # pure-Python parts only (Blender is imported inside its build())
import tile_export as TX
import city

# ---------------------------------------------------------------- colours of the city materials
# Linear RGB palettes copied from city.materials() (the "tint" of each vertex picks a colour along the list).
PALETTES = {
    'mud': [(0.27, 0.18, 0.105), (0.35, 0.245, 0.14), (0.24, 0.185, 0.13), (0.40, 0.30, 0.19)],
    'ochre': [(0.27, 0.065, 0.03), (0.33, 0.095, 0.045)],
    'goods': [(0.45, 0.33, 0.07), (0.40, 0.07, 0.03), (0.10, 0.20, 0.04), (0.50, 0.44, 0.33)],
    'thatch': [(0.21, 0.165, 0.085), (0.16, 0.13, 0.075), (0.13, 0.115, 0.085), (0.26, 0.205, 0.10)],
    'timber': [(0.085, 0.05, 0.03), (0.12, 0.075, 0.04), (0.07, 0.045, 0.03)],
    'lime': [(0.52, 0.48, 0.40), (0.60, 0.56, 0.48), (0.46, 0.41, 0.33)],
    'brick': [(0.17, 0.125, 0.09), (0.235, 0.18, 0.125)],
    'earthwork': [(0.20, 0.155, 0.10), (0.25, 0.195, 0.125)],
    'cloth': [(0.45, 0.07, 0.03), (0.62, 0.30, 0.04), (0.60, 0.55, 0.42), (0.08, 0.10, 0.28)],
    'crop': [(0.10, 0.13, 0.04), (0.20, 0.17, 0.075), (0.13, 0.14, 0.05), (0.16, 0.12, 0.07), (0.08, 0.11, 0.035), (0.22, 0.18, 0.085)],
    'pot': [(0.30, 0.12, 0.06), (0.16, 0.15, 0.15), (0.38, 0.20, 0.10)],
    'cow': [(0.62, 0.58, 0.50), (0.25, 0.14, 0.08), (0.50, 0.45, 0.38), (0.10, 0.08, 0.07)],
    'yard': [(0.19, 0.14, 0.085), (0.25, 0.19, 0.115), (0.21, 0.16, 0.10)],
    'road': [(0.27, 0.21, 0.135), (0.33, 0.265, 0.175), (0.29, 0.23, 0.15)],
    'street': [(0.19, 0.145, 0.095), (0.26, 0.205, 0.135), (0.21, 0.16, 0.10)],
    'sand': [(0.36, 0.31, 0.22), (0.43, 0.375, 0.27)],
    'gold': [(0.83, 0.56, 0.18)],
    'river': [(0.03, 0.05, 0.045)], 'water': [(0.03, 0.05, 0.045)], 'moat': [(0.03, 0.055, 0.03)],
    'leaf': [(0.024, 0.055, 0.016), (0.05, 0.085, 0.018)],
}
# photo texture (grey, box projected) and its size in metres per repeat, as real.upgrade() uses them
TEXTURE = {'mud': ('plaster', 2.2), 'lime': ('plaster', 2.8), 'ochre': ('plaster', 2.8), 'brick': ('plaster', 1.7), 'pot': ('plaster', 0.5),
           'timber': ('wood', 1.1), 'thatch': ('straw', 1.6), 'road': ('sand', 4.8), 'yard': ('sand', 3.7), 'sand': ('sand', 5.2),
           'street': ('sand', 3.0), 'earthwork': ('sand', 2.5), 'cloth': ('wool', 0.15), 'crop': ('sand', 6.0)}
WATER = ('river', 'water', 'moat')
TEX_SRC = {'plaster': 'PaintedPlaster017_Color.jpg', 'wood': 'Wood049_Color.jpg', 'sand': 'sand.jpg', 'wool': 'wool.jpg', 'straw': 'WoodFloor050_Color.jpg'}

def palette_colour(mat, t):
    P = PALETTES.get(mat, [(0.3, 0.3, 0.3)])
    if len(P) == 1: return P[0]
    u = min(0.9999, max(0.0, t)) * (len(P) - 1); i = int(u); f = u - i
    return tuple(P[i][k] * (1 - f) + P[i + 1][k] * f for k in range(3))

# ---------------------------------------------------------------- GLB reading and writing (small, no libraries)
def read_glb_positions(path):
    """POSITION array (N x 3, glTF axes: x east, y up, z = -north) of the first mesh of a .glb."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
    binp = 20 + n; blen = struct.unpack('<I', b[binp:binp + 4])[0]; BIN = b[binp + 8:binp + 8 + blen]
    acc = J['accessors'][J['meshes'][0]['primitives'][0]['attributes']['POSITION']]; bv = J['bufferViews'][acc['bufferView']]
    off = bv.get('byteOffset', 0) + acc.get('byteOffset', 0); stride = bv.get('byteStride', 12)
    raw = np.frombuffer(BIN, dtype=np.uint8, count=acc['count'] * stride, offset=off).reshape(acc['count'], stride)
    return raw[:, :12].copy().view(np.float32).reshape(-1, 3)

def write_glb(path, meshes):
    """meshes: list of dict(name, material, attrs={glTF name: (numpy array, normalized)}, indices).  One node per mesh.
    Float arrays are written as FLOAT, uint16 as UNSIGNED_SHORT, uint8 as UNSIGNED_BYTE."""
    J = dict(asset=dict(version='2.0', generator='rathayuga preview build_assets.py'), scene=0, scenes=[dict(nodes=[])],
             nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
    blob = bytearray(); COMP = {np.dtype(np.float32): 5126, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.uint32): 5125}
    def add(arr, target, norm=False, minmax=False):
        arr = np.ascontiguousarray(arr); off = len(blob); blob.extend(arr.tobytes())
        while len(blob) % 4: blob.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=off, byteLength=arr.nbytes, target=target))
        typ = 'SCALAR' if arr.ndim == 1 else {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[arr.shape[1]]
        a = dict(bufferView=len(J['bufferViews']) - 1, componentType=COMP[arr.dtype], count=int(arr.shape[0]), type=typ)
        if norm: a['normalized'] = True
        if minmax: a['min'] = arr.min(axis=0).tolist(); a['max'] = arr.max(axis=0).tolist()
        J['accessors'].append(a); return len(J['accessors']) - 1
    for m in meshes:
        J['materials'].append(dict(name=m['material'], pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], metallicFactor=0, roughnessFactor=0.9), doubleSided=True))
        at = {k: add(arr, 34962, norm, k == 'POSITION') for k, (arr, norm) in m['attrs'].items()}
        J['meshes'].append(dict(name=m['name'], primitives=[dict(attributes=at, indices=add(m['indices'].astype(np.uint32), 34963), material=len(J['materials']) - 1)]))
        J['nodes'].append(dict(mesh=len(J['meshes']) - 1, name=m['name'])); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    J['buffers'].append(dict(byteLength=len(blob)))
    js = json.dumps(J, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(blob), 0x004E4942)); f.write(bytes(blob))

def write_glb_pbr(path, meshes, materials, images):
    """Like write_glb, but materials are glTF material dicts (as exported, textures by index) and images are uris."""
    J = dict(asset=dict(version='2.0', generator='rathayuga preview build_assets.py'), scene=0, scenes=[dict(nodes=[])],
             nodes=[], meshes=[], materials=list(materials), accessors=[], bufferViews=[], buffers=[])
    if images:
        J['images'] = [dict(uri=u) for u in images]; J['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=10497, wrapT=10497)]
        J['textures'] = [dict(sampler=0, source=i) for i in range(len(images))]
    blob = bytearray(); COMP = {np.dtype(np.float32): 5126, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.uint32): 5125}
    def add(arr, target, norm=False, minmax=False):
        arr = np.ascontiguousarray(arr); off = len(blob); blob.extend(arr.tobytes())
        while len(blob) % 4: blob.append(0)
        J['bufferViews'].append(dict(buffer=0, byteOffset=off, byteLength=arr.nbytes, target=target))
        typ = 'SCALAR' if arr.ndim == 1 else {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[arr.shape[1]]
        a = dict(bufferView=len(J['bufferViews']) - 1, componentType=COMP[arr.dtype], count=int(arr.shape[0]), type=typ)
        if norm: a['normalized'] = True
        if minmax: a['min'] = arr.min(axis=0).tolist(); a['max'] = arr.max(axis=0).tolist()
        J['accessors'].append(a); return len(J['accessors']) - 1
    for m in meshes:
        at = {k: add(arr, 34962, norm, k == 'POSITION') for k, (arr, norm) in m['attrs'].items()}
        J['meshes'].append(dict(name=m['name'], primitives=[dict(attributes=at, indices=add(m['indices'].astype(np.uint16 if len(m['attrs']['POSITION'][0]) < 65536 else np.uint32), 34963), material=m['material'])]))
        J['nodes'].append(dict(mesh=len(J['meshes']) - 1, name=m['name'], extras=m.get('extras', {}))); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
    J['buffers'].append(dict(byteLength=len(blob)))
    for k in [k for k, v in J.items() if isinstance(v, list) and not v]: del J[k]
    js = json.dumps(J, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(blob), 0x004E4942)); f.write(bytes(blob))

def pbr_from_export(src, dst):
    """<id>_static.glb of tile_build -> the page's textured copy: one mesh per material (instances expanded, corners
    welded on place + texture coordinate + colour), reeds left out, the export's PBR materials kept as they are
    (textures at ../textures/ beside the tile folders).  Returns (vertices, materials) or None for an old export."""
    J, prims = TX.read_glb(src)
    if not J.get('images'): return None
    by = {}
    for p in prims:
        if p['extras'].get('group') == 'reeds': continue
        P = p['attrs']['POSITION']; UV = p['attrs'].get('TEXCOORD_0', np.zeros((len(P), 2))); C = p['attrs']['COLOR_0'][:, :3]; I = p['indices'].astype(np.int64)
        key = np.concatenate([np.round(P, 3), np.round(UV, 4), np.round(C, 3)], axis=1); u, inv = np.unique(key, axis=0, return_inverse=True)
        by.setdefault(p['material'], []).append((u[:, :3], u[:, 3:5], u[:, 5:], inv.reshape(-1)[I], p['extras']))
    names = [m['name'] for m in J['materials']]; meshes = []; mats = []; used = {}
    def tex_ix(i):
        uri = J['images'][J['textures'][i]['source']]['uri']
        if uri not in used: used[uri] = len(used)
        return used[uri]
    for mat in sorted(by):
        m = json.loads(json.dumps(J['materials'][names.index(mat)])); pm = m.get('pbrMetallicRoughness', {})
        for slot in (pm.get('baseColorTexture'), pm.get('metallicRoughnessTexture'), m.get('normalTexture'), m.get('occlusionTexture')):
            if slot: slot['index'] = tex_ix(slot['index'])
        mats.append(m)
        Ps, UVs, Cs, Is, n = [], [], [], [], 0
        for P, UV, C, I, ex in by[mat]: Ps.append(P); UVs.append(UV); Cs.append(C); Is.append(I + n); n += len(P)
        C = np.concatenate(Cs); C8 = np.concatenate([np.clip(np.round(C * 255), 0, 255), np.full((len(C), 1), 255)], axis=1).astype(np.uint8)
        ex = dict(by[mat][0][4]); ex.pop('instances', None); ex.pop('shared', None)
        meshes.append(dict(name='static_' + mat, material=len(mats) - 1, extras=ex, indices=np.concatenate(Is).astype(np.uint32),
                           attrs={'POSITION': (np.concatenate(Ps).astype(np.float32), False), 'TEXCOORD_0': (np.concatenate(UVs).astype(np.float32), False), 'COLOR_0': (C8, True)}))
    write_glb_pbr(dst, meshes, mats, [u for u, _ in sorted(used.items(), key=lambda kv: kv[1])])
    return sum(len(m['attrs']['POSITION'][0]) for m in meshes), sorted(by)

PBR_PREVIEW_PX = int(os.environ.get('PBR_PREVIEW_PX', '512'))     # the page's copies: half size (GPU memory of software WebGL)
PBR_SHARP = ('lime_plaster', 'mud_plaster', 'ground_earth', 'ground_town', 'ground_grass', 'timber', 'thatch')     # what he stands on and beside all day:
#   their colour picture stays as made (1024 px), so cracks and straw are seen from near (about 1 MB more to download, 30 MB more on the graphics chip)

def copy_pbr_textures():
    """pipeline/out/world/textures (made by pbr_lib.ensure if missing) -> assets/tiles/textures, scaled down to at most
    PBR_PREVIEW_PX (0: as made); returns the file names."""
    import pbr_lib
    from PIL import Image
    src = pbr_lib.ensure(os.path.join(OUT, 'world', 'textures')); dst = os.path.join(ASSETS, 'tiles', 'textures'); os.makedirs(dst, exist_ok=True); out = []
    stamp = os.path.join(dst, 'SIZE.txt'); size = f"{PBR_PREVIEW_PX}, whole: {' '.join(PBR_SHARP)}"; same = os.path.exists(stamp) and open(stamp).read().strip() == size
    for n in pbr_lib.SETS:
        for what, f in pbr_lib.files(n).items():
            whole = n in PBR_SHARP and what == 'basecolor'
            a, b = os.path.join(src, f), os.path.join(dst, f)
            if not same or not os.path.exists(b) or os.path.getmtime(b) < os.path.getmtime(a):
                im = Image.open(a)
                if PBR_PREVIEW_PX and not whole and max(im.size) > PBR_PREVIEW_PX:
                    k = PBR_PREVIEW_PX / max(im.size); im = im.resize((max(1, round(im.size[0] * k)), max(1, round(im.size[1] * k))), Image.LANCZOS)
                    im.save(b, **({'quality': 90} if f.endswith('.jpg') else {'optimize': True}))
                else: shutil.copy(a, b)
            out.append(f)
    open(stamp, 'w').write(size)
    return out

def static_meshes(prims):
    """Static town mesh: positions and colours only (no normals, no UVs: the page shades the faces flat and projects
    the photo textures from the position), which keeps a whole town at about 20 bytes per corner."""
    out = []
    for name, P, C, I in prims:
        C16 = np.concatenate([np.clip(np.round(C * 65535), 0, 65535), np.full((len(C), 1), 65535)], axis=1).astype(np.uint16)
        out.append(dict(name='static_' + name, material=name, attrs={'POSITION': (P.astype(np.float32), False), 'COLOR_0': (C16, True)}, indices=I))
    return out

# ---------------------------------------------------------------- trees: the real tree models of pipeline/real.py tree_lib()
TREE_SPEC = [('tree_Oak_Large_23399', 0.135, 'neem', 'oak'), ('tree_Oak_Large_7', 0.125, 'fig', 'willow'), ('tree_Oak_Medium_35729', 0.16, 'neem', 'oak'),
             ('tree_Oak_Medium_11', 0.15, 'fig', 'willow'), ('tree_Ash_Large_29919', 0.13, 'neem', 'oak'), ('tree_Ash_Medium_36330', 0.14, 'neem', 'willow'),
             ('tree_Ash_Small_26867', 0.15, 'neem', 'oak'), ('tree_Bush_1_45590', 0.12, 'neem', 'oak')]
LEAF_TEX = {'neem': 'leaf_ash.png', 'fig': 'leaf_oak.png'}

def export_trees():
    """Writes assets/trees/trees.glb (trunk and leaf-card mesh of each model, in metres, y up) and the leaf and bark
    pictures.  The page draws these for trees near the walker and simple shapes for far ones."""
    import gzip
    from PIL import Image
    d = os.path.join(ASSETS, 'trees'); os.makedirs(d, exist_ok=True); meshes = []; info = []
    for k, (f, sc, leaf, bark) in enumerate(TREE_SPEC):
        D = json.load(gzip.open(os.path.join(PIPE, 'tree', f + '.json.gz'), 'rt')); mi = {}
        for part, mat in (('branches', 'bark_' + bark), ('leaves', 'leaf_' + leaf)):
            q = D[part]; P = np.array(q['p'], dtype=np.float32).reshape(-1, 3) * sc     # tree json is already y up (real._mesh turns it to z up)
            N = np.array(q['n'], dtype=np.float32).reshape(-1, 3); UV = np.array(q['uv'], dtype=np.float32).reshape(-1, 2)
            UV[:, 1] = 1.0 - UV[:, 1]                                                     # glTF UV origin is top-left
            I = np.array(q['i'], dtype=np.uint32)
            meshes.append(dict(name='tree%d_%s' % (k, 'trunk' if part == 'branches' else 'leaves'), material=mat,
                               attrs={'POSITION': (P, False), 'NORMAL': (N, False), 'TEXCOORD_0': (UV, False)}, indices=I))
            mi[part] = dict(height=round(float(P[:, 1].max()), 2), radius=round(float(np.hypot(P[:, 0], P[:, 2]).max()), 2), vertices=len(P))
        info.append(dict(model=k, file=f, leaf=leaf, **{'height': mi['leaves']['height'], 'crown_radius': mi['leaves']['radius']}))
    write_glb(os.path.join(d, 'trees.glb'), meshes)
    for name, f in LEAF_TEX.items():
        Image.open(os.path.join(PIPE, 'tree', 'tex', f)).convert('RGBA').resize((512, 512), Image.LANCZOS).save(os.path.join(d, 'leaf_%s.png' % name))
    for b in ('oak', 'willow'):
        Image.open(os.path.join(PIPE, 'tree', 'tex', b + '_color.jpg')).convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(d, 'bark_%s.jpg' % b), quality=85)
    return dict(glb='trees/trees.glb', models=info)

# ---------------------------------------------------------------- the tile's built things, made the way tile_build.build() makes them
def height_grid(terrain_glb, size_m):
    """Terrain heights as an n x n grid [j north][i east], read from the exported mesh (the same grid tile_build used)."""
    P = read_glb_positions(terrain_glb); n = int(round(math.sqrt(len(P)))); step = size_m / (n - 1)
    H = np.zeros((n, n), dtype=np.float64)
    i = np.clip(np.round(P[:, 0] / step).astype(int), 0, n - 1); j = np.clip(np.round(-P[:, 2] / step).astype(int), 0, n - 1)
    H[j, i] = P[:, 1]
    return H, step

def make_hz(H, step):
    n = H.shape[0]
    def hz(lx, ly):          # same bilinear lookup as tile_build.build().hz
        i = max(0, min(n - 2, int(lx / step))); j = max(0, min(n - 2, int(ly / step)))
        u = min(1, max(0, lx / step - i)); w = min(1, max(0, ly / step - j))
        return H[j, i] * (1 - u) * (1 - w) + H[j, i + 1] * u * (1 - w) + H[j + 1, i] * (1 - u) * w + H[j + 1, i + 1] * u * w
    return hz

def tile_mesh_data(W, tid, place, hz):
    """Runs the road, river and settlement parts of tile_build.build() and returns city.MB data {material: (verts, faces, tints)}."""
    t = TB.tile_by_id(W, tid); box = TB.tile_box(W, t); x0, y0, x1, y1 = box; S = (x1 - x0) * 1000.0; OX, OY = x0 * 1000.0, y0 * 1000.0
    RV = TB.near_lines(TB.rivers(W), box, 1.0); RD = TB.near_lines(TB.roads(W), box, 0.2)
    city.R.seed(TB.seed_of('tile', tid, 'city'))
    mb = city.MB(); mb.trees = []
    loc = lambda p: (p[0] - OX, p[1] - OY)
    walls = [(s['pos_km'][0], s['pos_km'][1], TB.settlement_radius_m(s) * 0.82 / 1000) for s in TB.all_settlements(W) if str(s.get('kind')) in TB.WALLED]
    for rid, pts, wid, cls in RD:                                                   # roads (copied from tile_build.build)
        for a, b in TB.pieces(pts):
            ct = TB.clip_t(a, b, box)
            if not ct: continue
            a, b = (a[0] + (b[0] - a[0]) * ct[0], a[1] + (b[1] - a[1]) * ct[0]), (a[0] + (b[0] - a[0]) * ct[1], a[1] + (b[1] - a[1]) * ct[1])
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if any(abs(mid[0] - wx_) < h_ and abs(mid[1] - wy_) < h_ for wx_, wy_, h_ in walls): continue
            d, w = TB.river_at(mid[0], mid[1], RV) if RV else (1e9, 0)
            if d * 1000 < w / 2: continue
            ax, ay = a[0] * 1000 - OX, a[1] * 1000 - OY; bx, by = b[0] * 1000 - OX, b[1] * 1000 - OY; L = math.hypot(bx - ax, by - ay) or 1
            nx_, ny_ = -(by - ay) / L * wid / 2, (bx - ax) / L * wid / 2; ex, ey = (bx - ax) / L * 0.6, (by - ay) / L * 0.6
            mb.add('road', [(ax - nx_ - ex, ay - ny_ - ey, 0.1), (bx - nx_ + ex, by - ny_ + ey, 0.1), (bx + nx_ + ex, by + ny_ + ey, 0.1), (ax + nx_ - ex, ay + ny_ - ey, 0.1)], [(0, 1, 2, 3)], tint=0.5)
    for order, (rid, pts, ws) in enumerate(sorted(RV, key=lambda r: -max(r[2]))):      # river water: world_shape ribbons (as tile_build)
        vs, fs, idx = [], [], {}; z = TB.WS.WATER_Z - 0.01 * order
        for poly in TB.WS.ribbon(pts, ws, box):
            f_ = []
            for (px_, py_, sh_) in poly:
                key = (round(px_, 7), round(py_, 7))
                if key not in idx: idx[key] = len(vs); vs.append((px_ * 1000 - OX, py_ * 1000 - OY, z))
                if not f_ or f_[-1] != idx[key]: f_.append(idx[key])
            if len(f_) > 1 and f_[0] == f_[-1]: f_.pop()
            if len(f_) >= 3: fs.append(tuple(f_))
        if fs: mb.add('river', vs, fs, tint=0.5)
    for s in TB.all_settlements(W):                                                  # settlements: items anchored in this tile
        rad = TB.settlement_radius_m(s); cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000
        if cx + rad < OX or cx - rad > OX + S or cy + rad < OY or cy - rad > OY + S: continue
        for it in TB.settlement_plan(s, RV):
            ax_, ay_ = TB.anchor(it)
            if not TB.inside((ax_ / 1000, ay_ / 1000), box): continue
            city.R.seed(it[-1]); k = it[0]
            if k == 'wall': city.wall_run(mb, loc(it[1]), loc(it[2]), H=it[3])
            elif k == 'gate': p = loc(it[1]); city.gate(mb, p[0], p[1], it[2])
            elif k == 'palace': p = loc(it[1]); city.palace(mb, p[0], p[1])
            elif k == 'lot': b = it[1]; city.lots(mb, b[0] - OX, b[1] - OY, b[2] - OX, b[3] - OY, rich=it[2], dens=0.95, trees=True)
            elif k == 'hut': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], it[3], it[4])
            elif k == 'round_hut': p = loc(it[1]); city.round_hut(mb, p[0], p[1], it[2])
            elif k == 'tent': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], 4.0, 3.0, roof='gable')
            elif k == 'tower': p = loc(it[1]); city.tower(mb, p[0], p[1], it[2], w=it[3], H=it[4], roof='hip')
    R = random.Random(TB.seed_of('preview', tid))                                    # fields from the placements (4 x 4 grid plots)
    for fl in place.get('fields', []):
        (cx, cy), (pw, pd), a = fl['pos'], fl['size'], fl['rot']; c, s_ = math.cos(a), math.sin(a); vs, fs, q = [], [], 4
        for jj in range(q + 1):
            for ii in range(q + 1):
                px, py = (ii / q - 0.5) * pw, (jj / q - 0.5) * pd; vs.append((cx + px * c - py * s_, cy + px * s_ + py * c, 0.12))
        for jj in range(q):
            for ii in range(q): a_ = jj * (q + 1) + ii; fs.append((a_, a_ + 1, a_ + q + 2, a_ + q + 1))
        mb.add('crop', vs, fs, tint=R.random())
    out = {}
    for k, (v, f, tints) in mb.d.items():                                             # set the pieces onto the ground
        V = np.array(v, dtype=np.float64)
        if k != 'river':
            for q in range(len(V)): V[q, 2] += hz(V[q, 0], V[q, 1])
        out[k] = (V, f, tints)
    return out

def to_prims(data):
    """city.MB data -> GLB primitives: faces split into triangles (fan), the corners shared as in Blender, colours from the tints."""
    prims = []
    for mat, (V, faces, tints) in sorted(data.items()):
        tri = [(f[0], f[k], f[k + 1]) for f in faces for k in range(1, len(f) - 1)]
        if not tri: continue
        T = np.array(tri, dtype=np.int64); A, B, C_ = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
        ok = np.linalg.norm(np.cross(B - A, C_ - A), axis=1) > 1e-9; T = T[ok]
        col = np.array([palette_colour(mat, x) for x in tints], dtype=np.float64)
        Pg = np.stack([V[:, 0], V[:, 2], -V[:, 1]], axis=1)                       # Blender (x east, y north, z up) -> glTF (x, z, -y)
        prims.append((mat, Pg, col, T.reshape(-1).astype(np.uint32)))
    return prims

def prims_from_export(path):
    """<id>_static.glb of tile_build (tile_export.py) -> page primitives [(material, P glTF, colour linear, indices)]:
    colours made absolute, corners welded (same place and colour), all parts of one material merged, reeds left out."""
    J, prims = TX.read_glb(path); by = {}
    for p in prims:
        if p['extras'].get('group') == 'reeds': continue
        mean = np.array(p.get('material_extras', {}).get('texture_mean', [1, 1, 1]))      # textured: COLOR_0 is relative to the texture's mean
        P = p['attrs']['POSITION']; C = p['attrs']['COLOR_0'][:, :3] * np.array(p['base_colour'][:3]) * mean; I = p['indices'].astype(np.int64)
        key = np.concatenate([np.round(P, 3), np.round(C, 4)], axis=1); u, inv = np.unique(key, axis=0, return_inverse=True)
        by.setdefault(p['material'], []).append((u[:, :3], u[:, 3:], inv.reshape(-1)[I]))
    out = []
    for mat in sorted(by):
        Ps, Cs, Is, n = [], [], [], 0
        for P, C, I in by[mat]: Ps.append(P); Cs.append(C); Is.append(I + n); n += len(P)
        out.append((mat, np.concatenate(Ps), np.concatenate(Cs), np.concatenate(Is).astype(np.uint32)))
    return out

def terrain_layers(glb):
    """Names of the PBR ground layers in a terrain glb (tile_export.export_terrain), [] for an old one."""
    try:
        J, prims = TX.read_glb(glb); return [p['material'] for p in prims] if J.get('images') else []
    except Exception: return []

def value_noise(x, y, scale, seed):
    """Smooth value noise in world metres (cheap stand-in for Blender's noise in terrain_mat)."""
    gx, gy = x / scale, y / scale; i, j = np.floor(gx).astype(np.int64), np.floor(gy).astype(np.int64); u, v = gx - i, gy - j
    def hh(a, b): k = (a * 374761393 + b * 668265263 + seed * 1442695041) & 0xffffffff; k = ((k ^ (k >> 13)) * 1274126177) & 0xffffffff; return (k ^ (k >> 16)) / 0xffffffff
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    return hh(i, j) * (1 - u) * (1 - v) + hh(i + 1, j) * u * (1 - v) + hh(i, j + 1) * (1 - u) * v + hh(i + 1, j + 1) * u * v

def ground_colours(W, t, n, step):
    """Ground colour of each grid point, from the tile_build ground kinds and palettes (world noise, so tiles meet)."""
    gw = TB.ground_weights(W); x0, y0 = float(t['x']) * TB.tile_km(W), float(t['y']) * TB.tile_km(W)
    ii, jj = np.meshgrid(np.arange(n), np.arange(n)); wx = x0 * 1000 + ii * step; wy = y0 * 1000 + jj * step
    big = value_noise(wx, wy, 260.0, 1); mid = value_noise(wx, wy, 35.0, 2); fine = value_noise(wx, wy, 9.0, 3)
    out = np.zeros((n, n, 3))
    for j in range(n):
        for i in range(n):
            w = gw(wx[j, i] / 1000.0, wy[j, i] / 1000.0); col = np.zeros(3)
            for g, k in w.items():
                C = TB.PALETTE[g]; b = min(1, max(0, (big[j, i] - 0.38) / 0.24)); m = min(1, max(0, (mid[j, i] - 0.35) / 0.3))
                c1 = np.array(C[0]) * (1 - b) + np.array(C[1]) * b; c2 = np.array(C[2]) * (1 - m) + np.array(C[3]) * m
                col += k * (c1 * (1 - fine[j, i]) + c2 * fine[j, i])
            out[j, i] = col
    srgb = np.where(out <= 0.0031308, out * 12.92, 1.055 * np.power(np.maximum(out, 0), 1 / 2.4) - 0.055)
    return np.clip(np.round(srgb * 255), 0, 255).astype(np.uint8)

# ---------------------------------------------------------------- textures
def make_textures():
    from PIL import Image, ImageStat
    d = os.path.join(ASSETS, 'tex'); os.makedirs(d, exist_ok=True)
    for key, f in TEX_SRC.items():
        im = Image.open(os.path.join(PIPE, 'tex', f)).convert('L').resize((512, 512), Image.LANCZOS)
        if key == 'straw': im = im.resize((128, 512), Image.LANCZOS).resize((512, 512), Image.BICUBIC)   # long straw streaks
        mean = ImageStat.Stat(im).mean[0] or 1; k = 170.0 / mean          # every texture averages the same grey (~0.67)
        im = im.point(lambda v: max(0, min(255, int(v * k))))
        im.save(os.path.join(d, key + '.jpg'), quality=82)

# ---------------------------------------------------------------- main
def char_colours(c):
    """Colours (linear RGB) for the character's glb materials.  The glb export keeps only plain colour values, so cloth and
    skin (Blender node colours) arrive white; the page paints them with the colours char_build.py chose for the roster entry."""
    try:
        for name in ('mathutils', 'lib_scene', 'lib_outfit'):
            if name not in sys.modules: sys.modules[name] = types.ModuleType(name)
        sys.modules['mathutils'].Vector = lambda *a: a
        import char_build as CB, wardrobe as WD
        p = CB.plan(c); _, st = CB.style_for(p, WD)
        if hasattr(WD, 'outfit_style') and WD.roster_entry(c.get('id')) is not None: st = WD.outfit_style(c, st)
    except Exception as e:
        print('  colours for %s: %s' % (c.get('id'), e)); p, st = dict(skin=(0.29, 0.125, 0.065)), {}
    sash = st.get('sash') or (0.3, 0.05, 0.03)
    return {'Human.body': list(p['skin']), 'Dhoti': list(st.get('dhoti') or (0.5, 0.45, 0.35)), 'Sash': list(sash),
            'Uttariya': list(st.get('utt') or sash), 'Choli': list(st.get('blouse') or sash), 'Leather': [0.10, 0.05, 0.025],
            'QuiverLeather': [0.12, 0.06, 0.03], 'Wood': [0.16, 0.09, 0.04], 'Feather': [0.55, 0.52, 0.45], 'Human.high-poly': [0.05, 0.035, 0.03],
            'Steel': [0.20, 0.20, 0.22]}

def short_name(name):
    s = str(name).split(' (')[0].split(',')[0].strip()
    return s

def main():
    t0 = time.time(); W = TB.load_world()
    roster = {c['id']: c for c in json.load(open(os.path.join(REPO, 'game', 'characters', 'roster.json'), encoding='utf-8'))['characters']}
    bodies = os.path.join(REPO, 'game', 'characters', 'bodies.json')             # the ordinary people (crowd, soldiers, workers)
    if os.path.exists(bodies): roster.update({c['id']: c for c in json.load(open(bodies, encoding='utf-8'))['bodies']})
    only = [a for a in sys.argv[1:] if a.startswith('t_')]
    os.makedirs(ASSETS, exist_ok=True); make_textures(); trees = export_trees(); pbr_tex = copy_pbr_textures()
    tiles = []
    wdir = os.path.join(OUT, 'world')
    for tid in sorted(os.listdir(wdir)) if os.path.isdir(wdir) else []:
        src = os.path.join(wdir, tid); glb = os.path.join(src, tid + '_terrain.glb'); pl = os.path.join(src, tid + '_placements.json')
        if only and tid not in only: continue
        if not (os.path.exists(glb) and os.path.exists(pl)): continue
        t = TB.tile_by_id(W, tid); place = json.load(open(pl)); S = float(place.get('size_m', 1000))
        dst = os.path.join(ASSETS, 'tiles', tid); os.makedirs(dst, exist_ok=True)
        shutil.copy(glb, dst); shutil.copy(pl, dst)
        H, step = height_grid(glb, S); hz = make_hz(H, step)
        exported = os.path.join(src, tid + '_static.glb')
        if os.path.exists(exported): prims = prims_from_export(exported); source = 'tile_build export'
        else: prims = to_prims(tile_mesh_data(W, tid, place, hz)); source = 'layout re-run (tile built before the static export)'
        write_glb(os.path.join(dst, tid + '_static.glb'), static_meshes(prims))
        pbr = pbr_from_export(exported, os.path.join(dst, tid + '_static_pbr.glb')) if os.path.exists(exported) else None
        n = H.shape[0]; open(os.path.join(dst, tid + '_ground.bin'), 'wb').write(ground_colours(W, t, n, step).tobytes())
        info = {}
        if os.path.exists(os.path.join(src, tid + '.json')): info = json.load(open(os.path.join(src, tid + '.json')))
        for pic in (tid + '_map.jpg', tid + '_view.jpg'):
            if os.path.exists(os.path.join(src, pic)): shutil.copy(os.path.join(src, pic), dst)
        nverts = sum(len(p[1]) for p in prims)
        tiles.append(dict(id=tid, x=int(t['x']), y=int(t['y']), size_m=S, grid_n=n, grid_m=step, biome=place.get('biome'), region=t.get('region'),
                          terrain='tiles/%s/%s_terrain.glb' % (tid, tid), placements='tiles/%s/%s_placements.json' % (tid, tid),
                          static='tiles/%s/%s_static.glb' % (tid, tid), static_pbr=('tiles/%s/%s_static_pbr.glb' % (tid, tid)) if pbr else None,
                          terrain_layers=terrain_layers(glb), map=('tiles/%s/%s_map.jpg' % (tid, tid)) if os.path.exists(os.path.join(src, tid + '_map.jpg')) else None, ground='tiles/%s/%s_ground.bin' % (tid, tid),
                          height_min=round(float(H.min()), 2), height_max=round(float(H.max()), 2),
                          settlements=[s['name'] for s in place.get('settlements', []) if s.get('items_here')],
                          counts=dict(trees=len(place.get('trees', [])), buildings=len(place.get('buildings', [])), fields=len(place.get('fields', [])), static_vertices=nverts),
                          built_seconds=info.get('seconds'), static_source=source))
        print('tile %s: %d static vertices from %s (%s)' % (tid, nverts, source, ', '.join('%s %d' % (p[0], len(p[1])) for p in prims)), flush=True)
    chars = []
    cdir = os.path.join(OUT, 'chars')
    for cid in sorted(os.listdir(cdir)) if os.path.isdir(cdir) else []:
        glb = os.path.join(cdir, cid, cid + '.glb')
        if not os.path.exists(glb): continue
        dst = os.path.join(ASSETS, 'chars', cid); os.makedirs(dst, exist_ok=True)
        cut, gone, _ = hide_skin.hide(open(glb, 'rb').read()); open(os.path.join(dst, cid + '.glb'), 'wb').write(cut)
        c = roster.get(cid, {}); por = os.path.join(cdir, cid, cid + '_portrait.jpg')
        if os.path.exists(por): shutil.copy(por, dst)
        chars.append(dict(id=cid, name=c.get('name', cid), short=short_name(c.get('name', cid)), sex=c.get('sex'), height_cm=c.get('height_cm'),
                          glb='chars/%s/%s.glb' % (cid, cid), colours=char_colours(c) if c else {}, portrait=('chars/%s/%s_portrait.jpg' % (cid, cid)) if os.path.exists(por) else None,
                          skin_left_out=gone, mb=round(os.path.getsize(glb) / 1e6, 1)))
    # start: the school of arms (doc 14 C1) if its tile is built, else the middle of the first tile
    start = None
    for r in W.get('regions', []):
        for p in r.get('poi', []) or []:
            if p.get('id') == 'school_of_arms' and any(tl['x'] == int(p['pos_km'][0]) and tl['y'] == int(p['pos_km'][1]) for tl in tiles):
                start = dict(x_km=8.68, y_km=9.28, note='near the school of arms (doc 14 C1)')
    if not start and tiles: start = dict(x_km=tiles[0]['x'] + 0.5, y_km=tiles[0]['y'] + 0.5, note='middle of the first built tile')
    hero = 'p_sainik' if any(c['id'] == 'p_sainik' for c in chars) else (chars[0]['id'] if chars else None)
    pois = []
    for r in W.get('regions', []):
        for p in r.get('poi', []) or []:
            if p.get('pos_km') and any(tl['x'] == int(p['pos_km'][0]) and tl['y'] == int(p['pos_km'][1]) for tl in tiles):
                # clear_m: ground the world layout keeps free of houses round the POI (tile_build.clear_spots, doc 14 B4.2 P3)
                clear = float(p.get('clear_radius_m', getattr(TB, 'CLEAR_M', {}).get(p.get('id'), 0)) or 0)
                pois.append(dict(id=p.get('id'), name=p.get('name'), kind=p.get('kind'), pos_km=p['pos_km'], clear_m=clear))
    # street life: village props from pipeline/out/props (pipeline/props.py) for the props the tiles' place.life names,
    # and animals from pipeline/out/animals (pipeline/animals.py) with their clips.
    life = {}
    for kind in ('props', 'animals'):
        src = os.path.join(OUT, kind); cat = os.path.join(src, 'catalogue.json')
        if not os.path.exists(cat): continue
        dst = os.path.join(ASSETS, kind); os.makedirs(dst, exist_ok=True)
        items = [p for p in json.load(open(cat, encoding='utf-8'))[kind] if os.path.exists(os.path.join(src, p['id'] + '.glb'))]
        for p in items: shutil.copy(os.path.join(src, p['id'] + '.glb'), dst)
        life[kind] = dict(dir=kind + '/', catalogue=[dict(id=p['id'], kind=p.get('kind'), lod1_from_m=p.get('lod1_from_m'), clips=p.get('clips')) for p in items])
    M = dict(generated=time.strftime('%Y-%m-%d %H:%M:%S'), note='Review preview of pipeline outputs, not the game.',
             tile_km=TB.tile_km(W), origin_rule='floating origin: whole km under the player, shifts when more than 2000 m away (doc 14 B3)',
             start=start, hero=hero, trees=trees, tiles=tiles, pbr_textures=dict(dir='tiles/textures/', files=pbr_tex), characters=chars, pois=pois, life=life,
             speeds_mps=dict(walk=round(5 / 3.6, 2), run=round(15 / 3.6, 2), fast=15.6))
    json.dump(M, open(os.path.join(ASSETS, 'manifest.json'), 'w'), indent=1)
    print('manifest: %d tiles, %d characters, hero %s, start %s (%.0f s)' % (len(tiles), len(chars), hero, start, time.time() - t0))

if __name__ == '__main__':
    main()
