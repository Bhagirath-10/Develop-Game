"""Game-ready export of the static things of one world tile (doc 14 B4.2 request P1, doc 15 step 4).

tile_build.py builds walls, gates, palace, houses, huts, roads, river water, reeds and fields into one city.MB
(meshes keyed by material name) and tags every face with the kind of thing it belongs to and the building part it is
in.  This module turns that into two files (plain Python + numpy; the convex hulls come from a function the caller
gives, Blender's bmesh in tile_build.py):

  <id>_static.glb      what you see.  One node per (group, material): groups 'buildings' (walls, gates, palace,
                       houses, huts, tents, yards), 'roads', 'water' (the river ribbons, cut at the tile edge),
                       'fields', 'reeds'.  Every other mesh is merged per material (one draw call each).  Attributes: POSITION, TEXCOORD_0 (box projected, 1 unit =
                       1 m), COLOR_0 (the per-object colour variation); faceted meshes have their corners split per
                       face and no NORMAL (glTF: the client computes flat normals; Unity's RecalculateNormals gives
                       the same), round small things (pots, gold, goods) and the water share corners and carry NORMAL.  Materials carry real
                       base colours: final colour = baseColorFactor x COLOR_0, so any glTF viewer shows the Blender
                       look in flat colours; the game remaps the material by name (brick, timber, thatch, water ...).
                       Shared meshes (a town tile repeats the same small shapes thousands of times): a shape used
                       often (beam end, baluster, door leaf, post, pot, hut roof of one size class ...) is stored
                       once, in local metres with float positions, in a node '<group>_<material>_sharedNNN' that
                       places it by EXT_mesh_gpu_instancing (per instance TRANSLATION, ROTATION about the vertical,
                       SCALE within +-12 %; node extras: shared, instances).  glTFast and Blender read it; read_glb
                       below gives every instance as plain triangles.  This keeps the capital tile at ~5.5 MB
                       instead of ~16 MB.  Normals of smooth meshes are signed bytes (KHR_mesh_quantization).
  <id>_collision.glb   simplified colliders: one oriented box per house, hut, tent or cow; one convex hull per wall
                       run; gates and the palace as convex hulls of their large pieces (so the gate passage and the
                       pillared verandas stay walkable).  One node per kind (collision_walls, collision_palace, collision_houses), no
                       materials, positions and indices only.  Roads, fields, reeds and water are not solid; the
                       ground collides with the terrain mesh (<id>_terrain.glb).

Axes (both files, the same as <id>_terrain.glb): tile-local metres from the tile's south-west corner,
glTF x = east, glTF y = up, glTF -z = north.  The rotation rule is in tile_build.ROTATION_RULE."""
import json, math, struct
import numpy as np

# ---------------------------------------------------------------- material looks (linear RGB; copied from city.materials() and tile_build)
# name: (palette picked by the vertex 'tint' 0..1, roughness, metallic)
LOOKS = {
    'mud': ([(0.27, 0.18, 0.105), (0.35, 0.245, 0.14), (0.24, 0.185, 0.13), (0.40, 0.30, 0.19)], 0.85, 0.0),
    'ochre': ([(0.27, 0.065, 0.03), (0.33, 0.095, 0.045)], 0.85, 0.0),
    'goods': ([(0.45, 0.33, 0.07), (0.40, 0.07, 0.03), (0.10, 0.20, 0.04), (0.50, 0.44, 0.33), (0.30, 0.14, 0.05), (0.55, 0.25, 0.04)], 0.9, 0.0),
    'thatch': ([(0.21, 0.165, 0.085), (0.16, 0.13, 0.075), (0.13, 0.115, 0.085), (0.26, 0.205, 0.10)], 0.95, 0.0),
    'timber': ([(0.085, 0.05, 0.03), (0.12, 0.075, 0.04), (0.07, 0.045, 0.03)], 0.7, 0.0),
    'lime': ([(0.52, 0.48, 0.40), (0.60, 0.56, 0.48), (0.46, 0.41, 0.33)], 0.8, 0.0),
    'brick': ([(0.17, 0.125, 0.09), (0.235, 0.18, 0.125)], 0.9, 0.0),
    'earthwork': ([(0.20, 0.155, 0.10), (0.25, 0.195, 0.125)], 0.85, 0.0),
    'cloth': ([(0.45, 0.07, 0.03), (0.62, 0.30, 0.04), (0.60, 0.55, 0.42), (0.08, 0.10, 0.28), (0.50, 0.38, 0.08), (0.30, 0.03, 0.05)], 0.8, 0.0),
    'leaf': ([(0.018, 0.045, 0.010), (0.03, 0.07, 0.014), (0.05, 0.085, 0.018), (0.024, 0.055, 0.016)], 0.9, 0.0),
    'crop': ([(0.10, 0.13, 0.04), (0.20, 0.17, 0.075), (0.13, 0.14, 0.05), (0.16, 0.12, 0.07), (0.08, 0.11, 0.035), (0.22, 0.18, 0.085)], 0.9, 0.0),
    'pot': ([(0.30, 0.12, 0.06), (0.16, 0.15, 0.15), (0.38, 0.20, 0.10)], 0.6, 0.0),
    'people': ([(0.62, 0.56, 0.44), (0.50, 0.10, 0.04), (0.60, 0.33, 0.05), (0.62, 0.58, 0.48), (0.10, 0.12, 0.30)], 0.8, 0.0),
    'skin': ([(0.15, 0.078, 0.046), (0.19, 0.10, 0.06)], 0.6, 0.0),
    'cow': ([(0.62, 0.58, 0.50), (0.25, 0.14, 0.08), (0.50, 0.45, 0.38), (0.10, 0.08, 0.07)], 0.8, 0.0),
    'ground': ([(0.12, 0.105, 0.055), (0.17, 0.14, 0.075), (0.20, 0.17, 0.09)], 0.95, 0.0),
    'yard': ([(0.19, 0.14, 0.085), (0.25, 0.19, 0.115), (0.21, 0.16, 0.10)], 0.95, 0.0),
    'road': ([(0.27, 0.21, 0.135), (0.33, 0.265, 0.175), (0.29, 0.23, 0.15)], 0.95, 0.0),
    'street': ([(0.115, 0.082, 0.052), (0.19, 0.145, 0.095), (0.26, 0.205, 0.135), (0.21, 0.16, 0.10)], 0.9, 0.0),
    'sand': ([(0.36, 0.31, 0.22), (0.43, 0.375, 0.27)], 0.95, 0.0),
    'reed': ([(0.11, 0.13, 0.04), (0.20, 0.18, 0.08), (0.08, 0.11, 0.03), (0.25, 0.21, 0.10)], 0.8, 0.0),
    'water': ([(0.030, 0.045, 0.036), (0.045, 0.056, 0.042), (0.085, 0.08, 0.055)], 0.08, 0.0),   # deep middle .. silty shore
    'moat': ([(0.03, 0.055, 0.03)], 0.1, 0.0),
    'gold': ([(0.83, 0.56, 0.18)], 0.3, 1.0),
}
RENAME = {'river': 'water'}                       # MB key in tile_build -> exported material name
GROUP_OF = {'wall': 'buildings', 'gate': 'buildings', 'palace': 'buildings', 'house': 'buildings', 'tent': 'buildings', 'misc': 'buildings',
            'road': 'roads', 'river': 'water', 'field': 'fields', 'reed': 'reeds'}
GROUPS = ('buildings', 'roads', 'water', 'fields', 'reeds')
SOLID = {'buildings': True, 'roads': False, 'water': False, 'fields': False, 'reeds': False}
FLAT = ('yard', 'road', 'street', 'water', 'moat', 'crop', 'sand', 'reed')   # never solid
COLLIDER_OF = {'wall': 'walls', 'gate': 'walls', 'palace': 'palace', 'house': 'houses', 'tent': 'houses'}
SMOOTH = ('water', 'pot', 'gold', 'goods')         # shared corners with smooth normals (water: straight up); everything else flat
CAP_M2 = 0.03                                     # flat-shaded: horizontal faces smaller than this (tops of thin posts) are left out

def base_colour(name):
    """baseColorFactor of a material: the brightest value of its palette per channel, so COLOR_0 = colour / base stays in 0..1."""
    P = np.array(LOOKS.get(name, ([(0.3, 0.3, 0.3)], 0.9, 0.0))[0], dtype=np.float64)
    return P.max(axis=0)

def palette_colours(name, t):
    """Linear colour of each tint value t (0..1) along the material's palette (as city.tinted's colour ramp)."""
    P = np.array(LOOKS.get(name, ([(0.3, 0.3, 0.3)], 0.9, 0.0))[0], dtype=np.float64); t = np.clip(np.asarray(t, dtype=np.float64), 0.0, 0.9999)
    if len(P) == 1: return np.repeat(P, len(t), axis=0)
    u = t * (len(P) - 1); i = np.floor(u).astype(np.int64); f = (u - i)[:, None]
    return P[i] * (1 - f) + P[i + 1] * f

def to_gltf(a):
    """Blender tile-local (x east, y north, z up) -> glTF (x east, y up, z = -north)."""
    a = np.asarray(a, dtype=np.float64); return np.stack([a[:, 0], a[:, 2], -a[:, 1]], axis=1)

# ---------------------------------------------------------------- mesh assembly
def flat_mesh(V, faces, colour, smooth=False, water=False):
    """V: N x 3 (Blender axes), faces: list of index tuples, colour: N x 3 linear.  Returns dict of numpy arrays in glTF
    axes: P, UV, C, I (triangles) and, for smooth meshes, N.  Flat meshes get their corners split per face and NO normals
    (glTF: a client must then compute flat normals, which is what these faceted buildings want, at a third less size).
    Degenerate faces and the tiny tops of thin posts are dropped."""
    V = np.asarray(V, dtype=np.float64)
    if smooth:
        T = [(f[0], f[k], f[k + 1]) for f in faces for k in range(1, len(f) - 1)]
        T = np.array(T, dtype=np.int64).reshape(-1, 3)
        if not len(T): return None
        A, B, C_ = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]; fn = np.cross(B - A, C_ - A); ok = np.linalg.norm(fn, axis=1) > 1e-9; T, fn = T[ok], fn[ok]
        if not len(T): return None
        used = np.unique(T.reshape(-1)); remap = np.full(len(V), -1, dtype=np.int64); remap[used] = np.arange(len(used))
        P = V[used]; T = remap[T]
        if water: Nb = np.zeros_like(P); Nb[:, 2] = 1.0
        else:                                                                                # area-weighted vertex normals
            Nb = np.zeros_like(P)
            for k in range(3): np.add.at(Nb, T[:, k], fn)
            Nb /= np.maximum(np.linalg.norm(Nb, axis=1), 1e-12)[:, None]
        return dict(P=to_gltf(P), N=to_gltf(Nb), UV=box_uv(P, Nb), C=colour[used], I=T.reshape(-1))
    by_len = {}
    for f in faces:
        if len(f) >= 3: by_len.setdefault(len(f), []).append(f)
    Ps, UVs, Cs, Is = [], [], [], []; base = 0
    for L in sorted(by_len):
        F = np.array(by_len[L], dtype=np.int64); Q = V[F]                                   # m x L x 3
        n = np.cross(Q, np.roll(Q, -1, axis=1)).sum(axis=1); ln = np.linalg.norm(n, axis=1)  # Newell normal, length = 2 x area
        ok = (ln > 1e-9) & ~((np.abs(n[:, 2]) > 0.9 * ln) & (ln < 2 * CAP_M2))
        F, Q, n, ln = F[ok], Q[ok], n[ok], ln[ok]
        if not len(F): continue
        m = len(F); P = Q.reshape(-1, 3)
        Ps.append(P); UVs.append(box_uv(P, np.repeat(n / ln[:, None], L, axis=0))); Cs.append(colour[F.reshape(-1)])
        o = base + np.arange(m) * L
        Is.append(np.concatenate([np.stack([o, o + k, o + k + 1], axis=1) for k in range(1, L - 1)], axis=0).reshape(-1)); base += m * L
    if not Ps: return None
    return dict(P=to_gltf(np.concatenate(Ps)), UV=np.concatenate(UVs), C=np.concatenate(Cs), I=np.concatenate(Is))

def box_uv(P, Nb):
    """Box-projected UVs in metres (Blender axes in): top faces use (east, north), walls (along, up)."""
    an = np.abs(Nb); up = (an[:, 2] >= an[:, 0]) & (an[:, 2] >= an[:, 1]); ex = ~up & (an[:, 0] >= an[:, 1])
    u = np.where(up, P[:, 0], np.where(ex, P[:, 1], P[:, 0])); v = np.where(up, P[:, 1], P[:, 2])
    return np.stack([u, -v], axis=1)

def obb(P):
    """Oriented box around points (Blender axes): the smallest-area rectangle around the footprint (rotating calipers on
    the 2D convex hull), from the lowest to the highest point.  Returns (8 points, 12 triangles)."""
    xy = np.unique(np.round(P[:, :2], 4), axis=0); H = hull2d(xy)
    best = None
    for i in range(len(H)):
        e = H[(i + 1) % len(H)] - H[i]; L = np.hypot(*e)
        if L < 1e-9: continue
        u = e / L; v = np.array([-u[1], u[0]]); a = H @ u; b = H @ v
        area = (a.max() - a.min()) * (b.max() - b.min())
        if best is None or area < best[0]: best = (area, u, v, a.min(), a.max(), b.min(), b.max())
    if best is None: return None
    _, u, v, a0, a1, b0, b1 = best; z0, z1 = P[:, 2].min() - 0.2, P[:, 2].max()
    c = [u * a + v * b for a, b in ((a0, b0), (a1, b0), (a1, b1), (a0, b1))]
    pts = np.array([(q[0], q[1], z) for z in (z0, z1) for q in c])
    T = np.array([(0, 2, 1), (0, 3, 2), (4, 5, 6), (4, 6, 7), (0, 1, 5), (0, 5, 4), (1, 2, 6), (1, 6, 5), (2, 3, 7), (2, 7, 6), (3, 0, 4), (3, 4, 7)], dtype=np.int64)
    return pts, T

def hull2d(P):
    """Convex hull of 2D points (Andrew's monotone chain), counter-clockwise."""
    P = P[np.lexsort((P[:, 1], P[:, 0]))]
    if len(P) < 3: return P
    def half(pts):
        h = []
        for p in pts:
            while len(h) >= 2 and (h[-1][0] - h[-2][0]) * (p[1] - h[-2][1]) - (h[-1][1] - h[-2][1]) * (p[0] - h[-2][0]) <= 0: h.pop()
            h.append(p)
        return h
    lo, hi = half(P), half(P[::-1])
    return np.array(lo[:-1] + hi[:-1])

# ---------------------------------------------------------------- GLB writing and reading (no libraries)
COMP = {np.dtype(np.float32): 5126, np.dtype(np.uint16): 5123, np.dtype(np.uint8): 5121, np.dtype(np.uint32): 5125, np.dtype(np.int16): 5122, np.dtype(np.int8): 5120}
DT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32, 5122: np.int16, 5120: np.int8}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

class GLB:
    def __init__(s, extras=None):
        s.J = dict(asset=dict(version='2.0', generator='rathayuga pipeline/tile_export.py'), scene=0, scenes=[dict(nodes=[])],
                   nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[])
        if extras: s.J['asset']['extras'] = extras
        s.blob = bytearray(); s.mat_ix = {}
    def acc(s, arr, target, norm=False, minmax=False):
        arr = np.ascontiguousarray(arr); off = len(s.blob); s.blob.extend(arr.tobytes())
        while len(s.blob) % 4: s.blob.append(0)
        bv = dict(buffer=0, byteOffset=off, byteLength=arr.nbytes)
        if target: bv['target'] = target                                                 # (instance data: no target)
        s.J['bufferViews'].append(bv)
        typ = 'SCALAR' if arr.ndim == 1 else {2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[arr.shape[1]]
        a = dict(bufferView=len(s.J['bufferViews']) - 1, componentType=COMP[arr.dtype], count=int(arr.shape[0]), type=typ)
        if norm: a['normalized'] = True
        if minmax: a['min'] = [round(float(x), 4) for x in arr.min(axis=0)]; a['max'] = [round(float(x), 4) for x in arr.max(axis=0)]
        s.J['accessors'].append(a); return len(s.J['accessors']) - 1
    def material(s, name, extras=None):
        if name not in s.mat_ix:
            pal, rough, metal = LOOKS.get(name, ([(0.3, 0.3, 0.3)], 0.9, 0.0)); bc = base_colour(name)
            m = dict(name=name, pbrMetallicRoughness=dict(baseColorFactor=[round(float(c), 4) for c in bc] + [1.0], metallicFactor=metal, roughnessFactor=rough), doubleSided=True)
            if extras: m['extras'] = extras
            s.J['materials'].append(m); s.mat_ix[name] = len(s.J['materials']) - 1
        return s.mat_ix[name]
    def view(s, arr, target, stride=None):
        arr = np.ascontiguousarray(arr); off = len(s.blob); s.blob.extend(arr.tobytes())
        while len(s.blob) % 4: s.blob.append(0)
        bv = dict(buffer=0, byteOffset=off, byteLength=arr.nbytes, target=target)
        if stride: bv['byteStride'] = stride
        s.J['bufferViews'].append(bv); return len(s.J['bufferViews']) - 1
    def acc_on(s, view, comp, typ, start, count, elem_bytes, norm=False, mn=None, mx=None):
        a = dict(bufferView=view, byteOffset=start * elem_bytes, componentType=comp, count=int(count), type=typ)
        if norm: a['normalized'] = True
        if mn is not None: a['min'] = mn; a['max'] = mx
        s.J['accessors'].append(a); return len(s.J['accessors']) - 1
    def require(s, ext):
        for k in ('extensionsUsed', 'extensionsRequired'):
            if ext not in s.J.setdefault(k, []): s.J[k].append(ext)
    def indices(s, I, nverts):
        return s.acc(np.asarray(I).astype(np.uint16 if nverts < 65536 else np.uint32), 34963)
    def node(s, name, prims, extras=None, translation=None, scale=None, extensions=None):
        """prims: list of dict(attrs={glTF name: accessor}, indices=accessor, material=index or None)."""
        out = []
        for p in prims:
            q = dict(attributes=p['attrs'], indices=p['indices'])
            if p.get('material') is not None: q['material'] = p['material']
            out.append(q)
        s.J['meshes'].append(dict(name=name, primitives=out)); nd = dict(mesh=len(s.J['meshes']) - 1, name=name)
        if translation is not None: nd['translation'] = [float(x) for x in translation]
        if scale is not None: nd['scale'] = [float(x) for x in scale]
        if extras: nd['extras'] = extras
        if extensions: nd['extensions'] = extensions
        s.J['nodes'].append(nd); s.J['scenes'][0]['nodes'].append(len(s.J['nodes']) - 1)
    def write(s, path):
        s.J['buffers'] = [dict(byteLength=len(s.blob))] if s.blob else []
        if not s.J['scenes'][0]['nodes']: del s.J['scenes'][0]['nodes']                   # glTF: no empty arrays
        for k in [k for k, v in s.J.items() if isinstance(v, list) and not v]: del s.J[k]
        js = json.dumps(s.J, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + (8 + len(s.blob) if s.blob else 0)))
            f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
            if s.blob: f.write(struct.pack('<II', len(s.blob), 0x004E4942)); f.write(bytes(s.blob))
        return path

def read_glb(path):
    """(json, [dict(node, mesh, material, base_colour, attrs={name: float array}, indices)]) of every primitive of a .glb
    written by this module (or any plain glTF without sparse accessors)."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
    binp = 20 + n; BIN = b''
    if len(b) >= binp + 8: blen = struct.unpack('<I', b[binp:binp + 4])[0]; BIN = b[binp + 8:binp + 8 + blen]
    def get(ai):
        a = J['accessors'][ai]; bv = J['bufferViews'][a['bufferView']]; dt = np.dtype(DT[a['componentType']]); k = NCOMP[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', dt.itemsize * k)
        raw = np.frombuffer(BIN, dtype=np.uint8, count=(a['count'] - 1) * stride + dt.itemsize * k, offset=off)
        arr = np.lib.stride_tricks.as_strided(raw, shape=(a['count'], dt.itemsize * k), strides=(stride, 1)).copy().view(dt).reshape(a['count'], k)
        if a.get('normalized'): arr = np.maximum(arr.astype(np.float64) / np.iinfo(dt).max, -1.0)
        return arr if k > 1 else arr.reshape(-1)
    out = []
    for nd in J.get('nodes', []):
        if 'mesh' not in nd: continue
        me = J['meshes'][nd['mesh']]; inst = (nd.get('extensions') or {}).get('EXT_mesh_gpu_instancing')
        if inst:                                                                         # instances: translation, rotation, scale
            ia = inst['attributes']; m = J['accessors'][next(iter(ia.values()))]['count']
            iT = get(ia['TRANSLATION']).astype(np.float64) if 'TRANSLATION' in ia else np.zeros((m, 3))
            iR = quat_matrix(get(ia['ROTATION']).astype(np.float64)) if 'ROTATION' in ia else np.repeat(np.eye(3)[None], m, axis=0)
            iS = get(ia['SCALE']).astype(np.float64) if 'SCALE' in ia else np.ones((m, 3))
        for p in me['primitives']:
            mat = J['materials'][p['material']] if 'material' in p else {}
            attrs = {k: get(v) for k, v in p['attributes'].items()}; I = get(p['indices']) if 'indices' in p else None
            if inst:                                                                     # expanded: one copy per instance
                nv = len(attrs['POSITION']); P = attrs['POSITION'].astype(np.float64)
                attrs['POSITION'] = (np.einsum('mij,mnj->mni', iR, P[None] * iS[:, None]) + iT[:, None]).reshape(-1, 3)
                if 'NORMAL' in attrs:
                    Nn = np.einsum('mij,mnj->mni', iR, attrs['NORMAL'][None] / iS[:, None]); Nn /= np.maximum(np.linalg.norm(Nn, axis=2, keepdims=True), 1e-12)
                    attrs['NORMAL'] = Nn.reshape(-1, 3)
                for k in [k for k in attrs if k not in ('POSITION', 'NORMAL')]: attrs[k] = np.tile(attrs[k], (m, 1) if attrs[k].ndim > 1 else m)
                if I is not None: I = (I[None].astype(np.int64) + (np.arange(m) * nv)[:, None]).reshape(-1)
            if 'POSITION' in attrs:                                                      # quantized: node scale and translation
                attrs['POSITION'] = attrs['POSITION'].astype(np.float64) * np.array(nd.get('scale', [1, 1, 1])) + np.array(nd.get('translation', [0, 0, 0]))
            out.append(dict(node=nd.get('name'), mesh=me.get('name'), extras=nd.get('extras', {}), material=mat.get('name'),
                            base_colour=mat.get('pbrMetallicRoughness', {}).get('baseColorFactor', [1, 1, 1, 1]),
                            attrs=attrs, indices=I))
    return J, out

def quat_matrix(q):
    """3 x 3 rotation matrices of unit quaternions (x, y, z, w), m x 4 -> m x 3 x 3."""
    q = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-12); x, y, z, w = q.T
    return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], 1),
                     np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], 1),
                     np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1)], 1)

# ---------------------------------------------------------------- the two files
QSTEP = 65535
def write_prims(G, M, name):
    """Writes one mesh's arrays: POSITION as unsigned 16-bit normalized (KHR_mesh_quantization; the node's scale and
    translation give metres back: steps of size/65535, ~1.6 cm across a tile, ~0.5 mm in height), NORMAL (smooth meshes
    only; signed bytes, KHR_mesh_quantization), TEXCOORD_0 float, COLOR_0 RGBA bytes; cut into primitives of at most 65,535 corners so indices are 16-bit
    (same material, one after another).  Returns (primitives, translation, scale)."""
    P = M['P']; lo = P.min(axis=0); ext = np.maximum(P.max(axis=0) - lo, 1e-6)
    q = np.zeros((len(P), 4), np.uint16); q[:, :3] = np.clip(np.round((P - lo) / ext * QSTEP), 0, QSTEP)
    G.require('KHR_mesh_quantization')
    c8 = np.clip(np.round(M['C'] / np.maximum(base_colour(name), 1e-6) * 255), 0, 255).astype(np.uint8)
    c8 = np.concatenate([c8, np.full((len(c8), 1), 255, np.uint8)], axis=1)
    vp = G.view(q, 34962, stride=8); vu = G.view(M['UV'].astype(np.float32), 34962); vc = G.view(c8, 34962)
    vn = G.view(normals8(M['N']), 34962, stride=4) if 'N' in M else None
    T = M['I'].reshape(-1, 3); n = len(P)
    if n <= 65535: chunks = [(0, n, T)]
    elif 'N' in M: chunks = None                                                              # shared corners: keep 32-bit indices
    else:                                                                                     # split corners: faces are in corner order
        CH = 65000; k = T.min(axis=1) // CH; chunks = []
        for c in range(int(k.max()) + 1):
            Tc = T[k == c]
            if len(Tc): b0 = c * CH; chunks.append((b0, min(n, b0 + 65535), Tc - b0))
    prims = []; mat = G.material(name)
    for b0, b1, Tc in (chunks or [(0, n, T)]):
        cnt = b1 - b0; qq = q[b0:b1, :3]
        at = {'POSITION': G.acc_on(vp, 5123, 'VEC3', b0, cnt, 8, norm=True, mn=[int(x) for x in qq.min(axis=0)], mx=[int(x) for x in qq.max(axis=0)])}
        if vn is not None: at['NORMAL'] = G.acc_on(vn, 5120, 'VEC3', b0, cnt, 4, norm=True)
        at['TEXCOORD_0'] = G.acc_on(vu, 5126, 'VEC2', b0, cnt, 8); at['COLOR_0'] = G.acc_on(vc, 5121, 'VEC4', b0, cnt, 4, norm=True)
        prims.append(dict(attrs=at, indices=G.indices(Tc.reshape(-1), cnt if chunks else n), material=mat))
    return prims, lo, ext

def normals8(N):
    """Unit normals as signed normalized bytes, padded to 4 bytes per corner (KHR_mesh_quantization)."""
    q = np.zeros((len(N), 4), np.int8); q[:, :3] = np.clip(np.round(np.asarray(N) * 127), -127, 127); return q

def write_plain(G, M, name):
    """One primitive of a shared (instanced) mesh: POSITION float (the instance transforms come first, so no node
    dequantization), NORMAL bytes (smooth meshes), TEXCOORD_0 float, COLOR_0 RGBA bytes."""
    c8 = np.clip(np.round(M['C'] / np.maximum(base_colour(name), 1e-6) * 255), 0, 255).astype(np.uint8)
    c8 = np.concatenate([c8, np.full((len(c8), 1), 255, np.uint8)], axis=1); n = len(M['P'])
    at = {'POSITION': G.acc(M['P'].astype(np.float32), 34962, minmax=True)}
    if 'N' in M: at['NORMAL'] = G.acc_on(G.view(normals8(M['N']), 34962, stride=4), 5120, 'VEC3', 0, n, 4, norm=True); G.require('KHR_mesh_quantization')
    at['TEXCOORD_0'] = G.acc(M['UV'].astype(np.float32), 34962); at['COLOR_0'] = G.acc(c8, 34962, norm=True)
    return [dict(attrs=at, indices=G.indices(M['I'], n), material=G.material(name))]

# ---------------------------------------------------------------- shared meshes (instancing)
# A town repeats the same small shapes thousands of times (beam ends, balusters, door leaves, posts, pots, cows' legs,
# merlons ...).  Each such shape is stored once and placed by instances (EXT_mesh_gpu_instancing: translation,
# rotation about the vertical, scale) instead of being copied into the merged mesh.  Shapes are matched from the
# builder's own corners before they were set on the ground (raw): same faces, same corner layout, sizes within
# INSTANCE_STEP per axis (the instance scale makes up the rest, so the size is exact and box UVs stay within
# +-12 % of 1 unit = 1 m), and the tint rounded to one of TINT_LEVELS shades (a colour step too small to see).  A piece
# is placed level: at the mean of the ground heights under its corners, or, if it stands on the ground, at the lowest
# of them (sunk a little on the uphill side, never floating).  It is shared only if every corner lands within
# INSTANCE_TOL across and INSTANCE_VTOL up or down of where the builder put it (it set each corner on the ground); a
# big piece on sloping ground stays in the merged mesh.
INSTANCE_MIN = 12             # a shape used at least this often in a group and material is shared
INSTANCE_STEP = 1.25          # size classes per axis (factor)
INSTANCE_TOL = 0.015          # metres, across
INSTANCE_VTOL = 0.05          # metres, up and down: a whole piece stands level (the builder set each corner on the ground)
TINT_LEVELS = 3
NOT_SHARED = ('water', 'road', 'yard', 'street', 'crop', 'sand', 'moat', 'reed', 'ground')

def shared_shapes(V, raw, faces, tints, sel_ix, calls):
    """Splits the faces sel_ix (indices into faces) into shared shapes and the rest.  calls: the piece (builder call)
    of every face.  Returns ([dict(M=canonical corners, faces, tint, inst=[(translation, angle, scale)])], rest face
    indices)."""
    pieces = {}
    for fi in sel_ix: pieces.setdefault(calls[fi], []).append(fi)
    groups, rest = {}, []
    lg = math.log(INSTANCE_STEP)
    for call, fis in pieces.items():
        fs = [faces[i] for i in fis]; ix = sorted({i for f in fs for i in f}); n0, k = ix[0], ix[-1] - ix[0] + 1
        t = tints[n0] if len(tints) else 0.0
        if len(ix) != k or k < 4 or k > 96 or any(tints[i] != t for i in ix): rest += fis; continue
        P = raw[n0:n0 + k]; d = P[:, :2] - P[0, :2]; j = int(np.argmax(np.hypot(d[:, 0], d[:, 1]) > 1e-3))
        if not np.hypot(*d[j]) > 1e-3: rest += fis; continue
        a = math.atan2(d[j, 1], d[j, 0]); c, s_ = math.cos(a), math.sin(a)
        L = np.stack([d[:, 0] * c + d[:, 1] * s_, -d[:, 0] * s_ + d[:, 1] * c, P[:, 2]], 1); lo = L.min(axis=0); E = L.max(axis=0) - lo
        b = tuple(int(round(math.log(x) / lg)) if x > 1e-4 else None for x in E)
        En = np.array([INSTANCE_STEP ** bi if bi is not None else 1.0 for bi in b]); Sc = np.where(E > 1e-4, E / En, 1.0)
        Ln = (L - lo) / Sc; tb = min(TINT_LEVELS - 1, int(t * TINT_LEVELS))
        key = (tuple(tuple(i - n0 for i in f) for f in fs), b, tuple(np.round(Ln / 0.01).astype(np.int64).reshape(-1)), tb)
        g = V[n0:n0 + k, 2] - P[:, 2]                                                    # how far it was set onto the ground
        groups.setdefault(key, []).append((fis, n0, k, a, lo, Sc, Ln, g))
    out = []
    for key, lst in groups.items():
        if len(lst) < INSTANCE_MIN: rest += [i for it in lst for i in it[0]]; continue
        M = lst[0][6]; keep = []
        for fis, n0, k, a, lo, Sc, Ln, g in lst:
            c, s_ = math.cos(a), math.sin(a); Lr = M * Sc + lo
            base = lo[2] < 0.01; z = float(g.min() if base else g.mean())                # standing on the ground: never above it
            W_ = np.stack([raw[n0, 0] + Lr[:, 0] * c - Lr[:, 1] * s_, raw[n0, 1] + Lr[:, 0] * s_ + Lr[:, 1] * c, Lr[:, 2] + z], 1)
            dz = W_[:, 2] - V[n0:n0 + k, 2]
            if np.abs(W_[:, :2] - V[n0:n0 + k, :2]).max() <= INSTANCE_TOL and np.abs(dz).max() <= INSTANCE_VTOL and (not base or dz.max() <= INSTANCE_TOL):
                keep.append(((raw[n0, 0] + lo[0] * c - lo[1] * s_, raw[n0, 1] + lo[0] * s_ + lo[1] * c, lo[2] + z), a, Sc))
            else: rest += fis
        if len(keep) < INSTANCE_MIN: rest += [i for it in lst for i in it[0]]; continue   # (rest may then hold some twice)
        out.append(dict(M=M, faces=list(key[0]), tint=(key[3] + 0.5) / TINT_LEVELS, inst=keep))
    return out, sorted(set(rest))

def export_static(path, data, tags, parts, extras=None, shore=None, raw=None):
    """data: {MB key: (V N x 3 final Blender coords, faces, tints)}; tags: {MB key: [(part, call)] per face};
    parts: {part: (kind, mode)}; shore: per-vertex 0..1 of the 'river' key (water colour deep .. shallow); raw: {MB key:
    the corners before they were set on the ground} (turns on shared meshes, see shared_shapes).
    Writes <id>_static.glb; returns a summary {node name: dict(vertices, triangles, primitives[, instances])} (for a
    shared mesh: triangles drawn, all instances together)."""
    G = GLB(extras); summary = {}
    for grp in GROUPS:
        for key in sorted(data):
            V, faces, tints = data[key]; T = tags.get(key, [])
            sel = [i for i, (pt, _) in enumerate(T) if GROUP_OF.get(parts[pt][0], 'buildings') == grp]
            if not sel: continue
            name = RENAME.get(key, key); smooth = name in SMOOTH; shapes = []
            if key == 'river' and shore is not None and len(shore) == len(V):
                col = palette_colours('water', np.clip(np.asarray(shore) * 0.75, 0, 1))
            else: col = palette_colours(name, tints)
            if raw is not None and key in raw and name not in NOT_SHARED:
                shapes, sel = shared_shapes(np.asarray(V, dtype=np.float64), np.asarray(raw[key], dtype=np.float64), faces, tints, sel, [c for _, c in T])
            nm = grp + '_' + name
            ex = dict(group=grp, material=name, solid=SOLID[grp], shading='smooth' if smooth else 'flat')
            M = flat_mesh(V, [faces[i] for i in sel], col, smooth=smooth, water=name == 'water') if sel else None
            if M is not None:
                prims, tr, sc = write_prims(G, M, name)
                if name == 'water': ex.update(water=True, surface_y=round(float(M['P'][:, 1].max()), 3))
                G.node(nm, prims, ex, translation=tr, scale=sc)
                summary[nm] = dict(vertices=int(len(M['P'])), triangles=int(len(M['I']) // 3), primitives=len(prims))
            for j, sh in enumerate(shapes):
                k = len(sh['M']); Ms = flat_mesh(sh['M'], sh['faces'], palette_colours(name, [sh['tint']] * k), smooth=smooth)
                if Ms is None: continue
                tr_ = to_gltf(np.array([i[0] for i in sh['inst']])).astype(np.float32); ang = np.array([i[1] for i in sh['inst']])
                q = np.zeros((len(ang), 4)); q[:, 1] = np.sin(ang / 2); q[:, 3] = np.cos(ang / 2)  # about the vertical (glTF +y)
                q16 = np.round(q * 32767).astype(np.int16); S = np.array([i[2] for i in sh['inst']]); S = S[:, [0, 2, 1]].astype(np.float32)
                G.require('EXT_mesh_gpu_instancing')
                inst = dict(attributes=dict(TRANSLATION=G.acc(tr_, None), ROTATION=G.acc(q16, None, norm=True), SCALE=G.acc(S, None)))
                nmj = '%s_shared%03d' % (nm, j)
                G.node(nmj, write_plain(G, Ms, name), dict(ex, shared=True, instances=len(ang)), extensions=dict(EXT_mesh_gpu_instancing=inst))
                summary[nmj] = dict(vertices=int(len(Ms['P'])), triangles=int(len(Ms['I']) // 3) * len(ang), primitives=1, instances=len(ang))
    G.write(path); return summary

def colliders(data, tags, parts, hull):
    """{collider kind: [(points, triangles)]}: convex hulls ('hull' parts: the whole part; 'pieces' parts: each added
    piece of at least ~1 m3, so gate passages and pillared verandas stay open).  Flat things (yards, courtyards, pools)
    are left out.  hull(points N x 3) -> (points, triangles) or None."""
    idx = {}                                                    # (part, call or 0) -> {MB key: [vertex indices]}
    for key, (V, faces, _) in data.items():
        if RENAME.get(key, key) in FLAT: continue                                        # yards, courtyards, pools: ground cover
        for f, (pt, call) in zip(faces, tags.get(key, [])):
            kind, mode = parts[pt]
            if kind not in COLLIDER_OF or mode == 'none': continue
            idx.setdefault((pt, call if mode == 'pieces' else 0), {}).setdefault(key, []).extend(f)
    out = {}
    for (pt, call) in sorted(idx):
        kind, mode = parts[pt]
        V = np.unique(np.concatenate([np.asarray(data[k][0], dtype=np.float64)[np.array(ii)] for k, ii in sorted(idx[(pt, call)].items())]), axis=0)
        if len(V) < 4: continue
        ext = V.max(axis=0) - V.min(axis=0)
        if ext[2] < 0.3 or min(ext[0], ext[1]) < 0.05: continue                            # flat or a sheet
        if mode == 'pieces' and ext[0] * ext[1] * ext[2] < 1.0: continue                    # pillars, posts, finials
        h = obb(V) if COLLIDER_OF[kind] == 'houses' else hull(V)
        if h is None: continue
        out.setdefault(COLLIDER_OF[kind], []).append(h)
    return out

def export_collision(path, groups, extras=None):
    """groups: {kind: [(points N x 3 Blender axes, triangles M x 3)]} -> <id>_collision.glb, one node per kind."""
    G = GLB(extras); summary = {}
    for kind in sorted(groups):
        Ps, Is, base = [], [], 0
        for P, T in groups[kind]:
            Ps.append(np.asarray(P, dtype=np.float64)); Is.append(np.asarray(T, dtype=np.int64) + base); base += len(P)
        if not Ps: continue
        P = to_gltf(np.concatenate(Ps)); I = np.concatenate(Is).reshape(-1)
        G.node('collision_' + kind, [dict(attrs={'POSITION': G.acc(P.astype(np.float32), 34962, minmax=True)}, indices=G.indices(I, len(P)))],
               dict(collision=True, kind=kind, convex_pieces=len(groups[kind])))
        summary['collision_' + kind] = dict(hulls=len(groups[kind]), vertices=int(len(P)), triangles=int(len(I) // 3))
    G.write(path); return summary
