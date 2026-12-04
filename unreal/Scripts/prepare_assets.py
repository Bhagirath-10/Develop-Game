#!/usr/bin/env python3
"""Prepares the Blender pipeline's output for the Unreal import (docs/design/17-unreal-engine.md, "Asset flow").

    python3 unreal/Scripts/prepare_assets.py [--src pipeline/out] [--trees preview/site/assets/trees]
            [--tiles t_08_09,t_09_09] [--hero p_sainik] [--out unreal/Saved/RathayugaImport/bundle]

Plain Python 3 with numpy (no Blender, no Unreal). It writes a folder the Unreal script import_assets.py reads:

  bundle.json                  what is in the folder: tiles, materials, props, animals, trees, hero, start point
  tiles/<t>/<t>_terrain.glb    the ground: one mesh, one material slot per ground layer (base layer first)
  tiles/<t>/<t>_static.glb     the town: one mesh, one slot per material; the shapes placed many times by
                               EXT_mesh_gpu_instancing are copied into place (Nanite eats the triangles; one mesh
                               per tile keeps the draw calls low)
  tiles/<t>/<t>_collision.glb  the simplified colliders: one mesh, no material
  textures/*                   the shared PBR sets of the tiles (pipeline/out/world/textures)
  trees/tree<k>_<part>.glb     one mesh per tree model part (preview/site/assets/trees/trees.glb) + bark/leaf pictures
  props/<id>.glb, <id>_lod1.glb  each street-life prop split into its two LODs (materials and pictures kept)
  animals/<id>.glb             each animal with its second LOD removed (Unreal makes LODs itself)
  hero/<id>.glb                the playable hero as built (skinned, clips)

Why a preparation step: the tile files use KHR_mesh_quantization (16-bit positions with node scale) and
EXT_mesh_gpu_instancing, which glTF importers handle differently or not at all; here they become plain float meshes with
baked transforms, so what Unreal gets is the simplest possible glTF. Materials of the tiles and trees are made in
Unreal from bundle.json (vertex colour x texture x factor, ground layers blended by vertex alpha), the same rules as
preview/src/world.js.

Axes do not change here: every file stays glTF (x east, y up, z = -north, metres; tile files tile-local).
"""
import argparse
import hashlib
import json
import math
import os
import shutil
import struct
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent

GLB_MAGIC = 0x46546C67
CHUNK_JSON = 0x4E4F534A
CHUNK_BIN = 0x004E4942
COMPONENT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT2': 4, 'MAT3': 9, 'MAT4': 16}
NORM_DIV = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}

START_X_KM, START_Y_KM = 8.68, 9.28           # the school of arms (preview/build_assets.py start)
TREE_SCALE = 0.62                              # preview/src/world.js: k = 0.62 * size, y = z - 0.1
TREE_SINK_M = 0.1
CULL_TREES_M, CULL_PROPS_M = 1500.0, 250.0
# preview/src/world.js tree materials (texture, tint, UV repeat)
TREE_MATERIALS = {
    'leaf_neem': dict(texture='leaf_neem.png', tint=(0.6375, 0.8075, 0.51), tiling=(1.0, 1.0), foliage=True),
    'leaf_fig': dict(texture='leaf_fig.png', tint=(0.465, 0.6375, 0.375), tiling=(1.0, 1.0), foliage=True),
    'bark_oak': dict(texture='bark_oak.jpg', tint=(0.8, 0.72, 0.62), tiling=(1.0, 4.0), foliage=False),
    'bark_willow': dict(texture='bark_willow.jpg', tint=(0.7, 0.62, 0.52), tiling=(1.0, 4.0), foliage=False),
}


# ---------------------------------------------------------------- reading and writing .glb

def read_glb(path):
    data = Path(path).read_bytes()
    magic, _version, length = struct.unpack_from('<III', data, 0)
    if magic != GLB_MAGIC:
        raise ValueError('%s is not a .glb file' % path)
    off, gltf, binary = 12, None, b''
    while off < min(length, len(data)):
        size, kind = struct.unpack_from('<II', data, off)
        off += 8
        chunk = data[off:off + size]
        off += size
        if kind == CHUNK_JSON:
            gltf = json.loads(chunk.decode('utf-8'))
        elif kind == CHUNK_BIN and not binary:
            binary = bytes(chunk)
    if gltf is None:
        raise ValueError('%s has no JSON chunk' % path)
    return gltf, binary


def write_glb(path, gltf, binary):
    text = json.dumps(gltf, separators=(',', ':')).encode('utf-8')
    text += b' ' * (-len(text) % 4)
    binary = bytes(binary) + b'\0' * (-len(binary) % 4)
    total = 12 + 8 + len(text) + ((8 + len(binary)) if binary else 0)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', GLB_MAGIC, 2, total))
        f.write(struct.pack('<II', len(text), CHUNK_JSON))
        f.write(text)
        if binary:
            f.write(struct.pack('<II', len(binary), CHUNK_BIN))
            f.write(binary)


def read_accessor(gltf, binary, index):
    """The accessor as a (count, width) array; normalized integers become floats in [-1, 1] / [0, 1]."""
    acc = gltf['accessors'][index]
    if 'sparse' in acc:
        raise ValueError('sparse accessors are not supported (accessor %d)' % index)
    dtype = np.dtype(COMPONENT[acc['componentType']])
    width = WIDTH[acc['type']]
    count = acc['count']
    if 'bufferView' not in acc:
        arr = np.zeros((count, width), dtype=dtype)
    else:
        view = gltf['bufferViews'][acc['bufferView']]
        if view.get('buffer', 0) != 0:
            raise ValueError('only the .glb binary chunk is supported as a buffer')
        start = view.get('byteOffset', 0) + acc.get('byteOffset', 0)
        stride = view.get('byteStride') or dtype.itemsize * width
        arr = np.ndarray((count, width), dtype=dtype, buffer=binary, offset=start, strides=(stride, dtype.itemsize)).copy()
    if acc.get('normalized') and acc['componentType'] in NORM_DIV:
        arr = np.maximum(arr.astype(np.float64) / NORM_DIV[acc['componentType']], -1.0).astype(np.float32)
    return arr


class GlbWriter:
    """Builds a small glTF: float positions, normals and UVs, 8-bit colours, uint32 indices, named materials without textures."""

    def __init__(self, generator='rathayuga unreal/Scripts/prepare_assets.py'):
        self.gltf = {'asset': {'version': '2.0', 'generator': generator}, 'scene': 0, 'scenes': [{'nodes': []}],
                     'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': [{'byteLength': 0}]}
        self.binary = bytearray()
        self.material_index = {}

    def _view(self, data, target):
        self.binary += b'\0' * (-len(self.binary) % 4)
        view = {'buffer': 0, 'byteOffset': len(self.binary), 'byteLength': len(data)}
        if target:
            view['target'] = target
        self.binary += data
        self.gltf['bufferViews'].append(view)
        return len(self.gltf['bufferViews']) - 1

    def accessor(self, arr, component, kind, target=None, minmax=False, normalized=False):
        if normalized:
            arr = np.round(np.clip(arr, 0.0, 1.0) * NORM_DIV[component])
        arr = np.ascontiguousarray(arr, dtype=COMPONENT[component])
        acc = {'bufferView': self._view(arr.tobytes(), target), 'componentType': component, 'count': int(arr.shape[0]), 'type': kind}
        if normalized:
            acc['normalized'] = True
        if minmax and len(arr):
            acc['min'] = [float(v) for v in arr.min(axis=0)]
            acc['max'] = [float(v) for v in arr.max(axis=0)]
        self.gltf['accessors'].append(acc)
        return len(self.gltf['accessors']) - 1

    def material(self, name, factors=None):
        if name not in self.material_index:
            mat = {'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 1.0}, 'doubleSided': True}
            if factors:
                mat['pbrMetallicRoughness'].update(factors)
            self.gltf['materials'].append(mat)
            self.material_index[name] = len(self.gltf['materials']) - 1
        return self.material_index[name]

    def add_mesh(self, name, parts, with_materials=True):
        """parts: list of dict(material, P, N, UV, C, I). One node, one mesh, one primitive per part."""
        prims = []
        for part in parts:
            attrs = {'POSITION': self.accessor(part['P'], 5126, 'VEC3', 34962, minmax=True)}
            if part.get('N') is not None:
                attrs['NORMAL'] = self.accessor(part['N'], 5126, 'VEC3', 34962)
            if part.get('UV') is not None:
                attrs['TEXCOORD_0'] = self.accessor(part['UV'], 5126, 'VEC2', 34962)
            if part.get('C') is not None:
                attrs['COLOR_0'] = self.accessor(part['C'], 5121, 'VEC4', 34962, normalized=True)   # 8-bit, as exported
            prim = {'attributes': attrs, 'indices': self.accessor(part['I'].reshape(-1, 1), 5125, 'SCALAR', 34963), 'mode': 4}
            if with_materials and part.get('material'):
                prim['material'] = self.material(part['material'], part.get('factors'))
            prims.append(prim)
        self.gltf['meshes'].append({'name': name, 'primitives': prims})
        self.gltf['nodes'].append({'name': name, 'mesh': len(self.gltf['meshes']) - 1})
        self.gltf['scenes'][0]['nodes'].append(len(self.gltf['nodes']) - 1)

    def save(self, path):
        if not self.gltf['materials']:
            del self.gltf['materials']
        self.gltf['buffers'][0]['byteLength'] = len(self.binary)
        write_glb(path, self.gltf, self.binary)


# ---------------------------------------------------------------- transforms

def trs_matrix(node):
    if 'matrix' in node:
        return np.array(node['matrix'], dtype=np.float64).reshape(4, 4).T     # glTF matrices are column-major
    t = np.array(node.get('translation', [0, 0, 0]), dtype=np.float64)
    x, y, z, w = node.get('rotation', [0, 0, 0, 1])
    s = np.array(node.get('scale', [1, 1, 1]), dtype=np.float64)
    r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]], dtype=np.float64)
    m = np.eye(4)
    m[:3, :3] = r * s[None, :]
    m[:3, 3] = t
    return m


def instance_matrices(gltf, binary, node):
    ext = node.get('extensions', {}).get('EXT_mesh_gpu_instancing')
    if not ext:
        return None
    attrs = ext.get('attributes', {})
    count = None
    cols = {}
    for key in ('TRANSLATION', 'ROTATION', 'SCALE'):
        if key in attrs:
            cols[key] = read_accessor(gltf, binary, attrs[key]).astype(np.float64)
            count = len(cols[key])
    if not count:
        return []
    mats = []
    for i in range(count):
        n = {}
        if 'TRANSLATION' in cols:
            n['translation'] = cols['TRANSLATION'][i].tolist()
        if 'ROTATION' in cols:
            q = cols['ROTATION'][i]
            q = q / max(1e-12, float(np.linalg.norm(q)))
            n['rotation'] = q.tolist()
        if 'SCALE' in cols:
            n['scale'] = cols['SCALE'][i].tolist()
        mats.append(trs_matrix(n))
    return mats


def walk_nodes(gltf):
    """(node index, world matrix) for every node of the default scene, parents first."""
    scene = gltf.get('scenes', [{}])[gltf.get('scene', 0)]
    roots = scene.get('nodes', list(range(len(gltf.get('nodes', [])))))
    stack = [(i, np.eye(4)) for i in reversed(roots)]
    while stack:
        i, parent = stack.pop()
        node = gltf['nodes'][i]
        world = parent @ trs_matrix(node)
        yield i, world
        for c in reversed(node.get('children', [])):
            stack.append((c, world))


def face_normals_unwelded(P, I):
    """Flat shading: every triangle gets its own three corners and its face normal."""
    tri = I.reshape(-1, 3)
    Pn = P[tri].reshape(-1, 3)
    a, b, c = P[tri[:, 0]], P[tri[:, 1]], P[tri[:, 2]]
    n = np.cross(b - a, c - a)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    N = np.repeat(n, 3, axis=0)
    return Pn, N, tri.reshape(-1), np.arange(len(Pn), dtype=np.uint32)


def gather_parts(gltf, binary, select, flat_if_no_normals=True):
    """Every triangle primitive of the selected nodes in scene space (node transforms and GPU instances baked).
    select(node_index, node) -> output name or None. Returns {name: {material name: [part, ...]}}."""
    out = {}
    materials = gltf.get('materials', [])
    for ni, world in walk_nodes(gltf):
        node = gltf['nodes'][ni]
        if 'mesh' not in node or 'skin' in node:
            continue
        name = select(ni, node)
        if not name:
            continue
        instances = instance_matrices(gltf, binary, node)
        placements = [world @ m for m in instances] if instances is not None else [world]
        for prim in gltf['meshes'][node['mesh']].get('primitives', []):
            if prim.get('mode', 4) != 4:
                continue
            attrs = prim['attributes']
            P0 = read_accessor(gltf, binary, attrs['POSITION']).astype(np.float64)
            N0 = read_accessor(gltf, binary, attrs['NORMAL']).astype(np.float64) if 'NORMAL' in attrs else None
            UV = read_accessor(gltf, binary, attrs['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in attrs else None
            C = None
            if 'COLOR_0' in attrs:
                C = read_accessor(gltf, binary, attrs['COLOR_0']).astype(np.float32)
                if C.shape[1] == 3:
                    C = np.concatenate([C, np.ones((len(C), 1), np.float32)], axis=1)
            I = (read_accessor(gltf, binary, prim['indices']).reshape(-1).astype(np.uint32)
                 if 'indices' in prim else np.arange(len(P0), dtype=np.uint32))
            mat_name = materials[prim['material']].get('name', 'material%d' % prim['material']) if 'material' in prim else ''
            for m in placements:
                P = P0 @ m[:3, :3].T + m[:3, 3]
                N = None
                if N0 is not None:
                    nm = np.linalg.inv(m[:3, :3]).T
                    N = N0 @ nm.T
                    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12)
                tri = I.copy()
                if np.linalg.det(m[:3, :3]) < 0:                 # a mirror flips the winding
                    tri = tri.reshape(-1, 3)[:, [0, 2, 1]].reshape(-1)
                part = {'P': P.astype(np.float32), 'N': None if N is None else N.astype(np.float32), 'UV': UV, 'C': C, 'I': tri}
                if part['N'] is None and flat_if_no_normals:
                    Pn, Nn, src, newI = face_normals_unwelded(part['P'], tri)
                    part = {'P': Pn.astype(np.float32), 'N': Nn.astype(np.float32),
                            'UV': None if UV is None else UV[src], 'C': None if C is None else C[src], 'I': newI}
                out.setdefault(name, {}).setdefault(mat_name, []).append(part)
    return out


def merge_parts(parts):
    """Joins parts of one material into one (missing attributes are filled: UV 0, colour white, normal up)."""
    want_uv = any(p['UV'] is not None for p in parts)
    want_c = any(p['C'] is not None for p in parts)
    want_n = any(p['N'] is not None for p in parts)
    P, N, UV, C, I = [], [], [], [], []
    base = 0
    for p in parts:
        n = len(p['P'])
        P.append(p['P'])
        if want_n:
            N.append(p['N'] if p['N'] is not None else np.tile(np.array([[0, 1, 0]], np.float32), (n, 1)))
        if want_uv:
            UV.append(p['UV'] if p['UV'] is not None else np.zeros((n, 2), np.float32))
        if want_c:
            C.append(p['C'] if p['C'] is not None else np.ones((n, 4), np.float32))
        I.append(p['I'].astype(np.uint64) + base)
        base += n
    if base >= 2 ** 32:
        raise ValueError('mesh too large for 32-bit indices')
    return {'P': np.concatenate(P), 'N': np.concatenate(N) if want_n else None, 'UV': np.concatenate(UV) if want_uv else None,
            'C': np.concatenate(C) if want_c else None, 'I': np.concatenate(I).astype(np.uint32)}


def write_single_mesh(path, mesh_name, by_material, order=None, with_materials=True):
    """One .glb with one mesh; one primitive (material slot) per material name, in the given order."""
    names = list(by_material)
    if order:
        names.sort(key=lambda m: (order.index(m) if m in order else len(order), m))
    w = GlbWriter()
    parts = []
    for m in names:
        part = merge_parts(by_material[m])
        part['material'] = m or 'default'
        parts.append(part)
    w.add_mesh(mesh_name, parts, with_materials=with_materials)
    w.save(path)
    return [p['material'] for p in parts], int(sum(len(p['I']) for p in parts) // 3)


# ---------------------------------------------------------------- materials

class MaterialTable:
    """The Unreal materials to make, by key. The same parameters give the same key across tiles."""

    def __init__(self):
        self.by_key = {}
        self.key_of = {}

    def add(self, name, params):
        blob = json.dumps(params, sort_keys=True)
        if blob in self.key_of:
            return self.key_of[blob]
        key = name
        if key in self.by_key:
            key = '%s_%s' % (name, hashlib.sha1(blob.encode()).hexdigest()[:6])
        self.by_key[key] = dict(params, name=name)
        self.key_of[blob] = key
        return key


def texture_path(gltf, tex_ref, src_dir, out_dir, copied):
    """Copies the picture of a glTF texture reference (external file next to the .glb) into out/textures."""
    if not tex_ref:
        return None
    tex = gltf.get('textures', [])[tex_ref['index']]
    image = gltf.get('images', [])[tex.get('source', 0)]
    uri = image.get('uri')
    if not uri or uri.startswith('data:'):
        return None
    src = (Path(src_dir) / uri).resolve()
    if not src.exists():
        print('  warning: missing texture %s' % src)
        return None
    rel = 'textures/' + src.name
    if rel not in copied:
        (Path(out_dir) / 'textures').mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, Path(out_dir) / rel)
        copied.add(rel)
    return rel


def tile_material_params(gltf, mat, src_dir, out_dir, copied, kind):
    pbr = mat.get('pbrMetallicRoughness', {})
    extras = mat.get('extras', {}) or {}
    params = {
        'kind': kind,
        'base_color': [round(float(v), 5) for v in pbr.get('baseColorFactor', [1, 1, 1, 1])],
        'roughness': round(float(pbr.get('roughnessFactor', 1.0)), 4),
        'metallic': round(float(pbr.get('metallicFactor', 0.0)), 4),
        'two_sided': bool(mat.get('doubleSided', False)),
        'textures': {},
        'uv_tiling': [1.0, 1.0],
    }
    for slot, ref in (('base', pbr.get('baseColorTexture')), ('normal', mat.get('normalTexture')),
                      ('orm', pbr.get('metallicRoughnessTexture') or mat.get('occlusionTexture'))):
        p = texture_path(gltf, ref, src_dir, out_dir, copied)
        if p:
            params['textures'][slot] = p
    if kind == 'terrain_layer':
        params['layer'] = int(extras.get('layer', 0))
    if extras.get('pbr'):
        params['pbr_set'] = extras['pbr']
    return params


# ---------------------------------------------------------------- tiles

def ground_height(terrain_glb, east_m, north_m):
    """Height of the ground at a tile-local point: mean of the terrain vertices within 12 m (grid 10 m)."""
    gltf, binary = read_glb(terrain_glb)
    best = None
    for _ni, node in enumerate(gltf['nodes']):
        if 'mesh' not in node:
            continue
        for prim in gltf['meshes'][node['mesh']]['primitives']:
            P = read_accessor(gltf, binary, prim['attributes']['POSITION']).astype(np.float64)
            P = P @ trs_matrix(node)[:3, :3].T + trs_matrix(node)[:3, 3]
            d = np.hypot(P[:, 0] - east_m, P[:, 2] + north_m)
            near = P[d < 12.0]
            if len(near):
                best = float(near[:, 1].mean())
            break
        if best is not None:
            break
    return best


def prepare_tile(tile_dir, tile_id, out_dir, materials, copied, catalogue_props, catalogue_animals, tree_models):
    tx, ty = int(tile_id[2:4]), int(tile_id[5:7])
    files = {k: tile_dir / ('%s_%s.glb' % (tile_id, k)) for k in ('terrain', 'static', 'collision')}
    if not files['terrain'].exists():
        print('  %s: no terrain, skipped' % tile_id)
        return None
    entry = {'id': tile_id, 'x': tx, 'y': ty}
    out_tile = Path(out_dir) / 'tiles' / tile_id

    # Ground: one mesh, base layer first, each layer a slot.
    g, b = read_glb(files['terrain'])
    parts = gather_parts(g, b, lambda ni, node: 'terrain', flat_if_no_normals=False)
    by_mat = parts.get('terrain', {})
    layer_of = {}
    slots = {}
    for mat in g.get('materials', []):
        name = mat.get('name', '')
        if name not in by_mat:
            continue
        params = tile_material_params(g, mat, files['terrain'].parent, out_dir, copied, 'terrain_layer')
        layer_of[name] = params.get('layer', 0)
        if params['layer'] == 0:
            params['kind'] = 'surface'                 # the base layer is opaque
        slots[name] = materials.add(name, params)
    order = sorted(by_mat, key=lambda m: layer_of.get(m, 99))
    names, tris = write_single_mesh(out_tile / ('%s_terrain.glb' % tile_id), 'terrain', by_mat, order)
    entry['terrain'] = {'file': 'tiles/%s/%s_terrain.glb' % (tile_id, tile_id), 'slots': {n: slots.get(n) for n in names}, 'triangles': tris}

    if files['static'].exists():
        g, b = read_glb(files['static'])
        parts = gather_parts(g, b, lambda ni, node: 'static')
        by_mat = parts.get('static', {})
        slots = {}
        for mat in g.get('materials', []):
            name = mat.get('name', '')
            if name in by_mat:
                slots[name] = materials.add(name, tile_material_params(g, mat, files['static'].parent, out_dir, copied, 'surface'))
        if by_mat:
            names, tris = write_single_mesh(out_tile / ('%s_static.glb' % tile_id), 'static', by_mat)
            entry['static'] = {'file': 'tiles/%s/%s_static.glb' % (tile_id, tile_id), 'slots': {n: slots.get(n) for n in names}, 'triangles': tris}

    if files['collision'].exists():
        g, b = read_glb(files['collision'])
        parts = gather_parts(g, b, lambda ni, node: 'collision', flat_if_no_normals=False)
        if parts.get('collision'):
            merged = {'': [p for plist in parts['collision'].values() for p in plist]}
            _names, tris = write_single_mesh(out_tile / ('%s_collision.glb' % tile_id), 'collision', merged, with_materials=False)
            entry['collision'] = {'file': 'tiles/%s/%s_collision.glb' % (tile_id, tile_id), 'triangles': tris}

    # Placements: trees and street life (tile-local metres, rot radians).
    place_file = tile_dir / ('%s_placements.json' % tile_id)
    place = json.loads(place_file.read_text()) if place_file.exists() else {}
    trees = {}
    for t in place.get('trees', []):
        k = int(t.get('model', 0))
        if tree_models is not None and k not in tree_models:
            continue
        rec = trees.setdefault(k, {'model': k, 'placements': [], 'scales': []})
        rec['placements'].append([round(t['pos'][0], 3), round(t['pos'][1], 3), round(t.get('z', 0.0) - TREE_SINK_M, 3), round(t.get('rot', 0.0), 4)])
        rec['scales'].append(round(TREE_SCALE * t.get('size', 1.0), 4))
    entry['trees'] = [trees[k] for k in sorted(trees)]
    props, animals = {}, []
    for e in place.get('life', []):
        p = [round(e['pos'][0], 3), round(e['pos'][1], 3), round(e.get('z', 0.0), 3), round(e.get('rot', 0.0), 4)]
        if e.get('type') == 'prop' and e.get('id') in catalogue_props:
            props.setdefault(e['id'], {'id': e['id'], 'placements': [], 'blocks': bool(catalogue_props[e['id']].get('blocks'))})['placements'].append(p)
        elif e.get('type') == 'animal' and e.get('id') in catalogue_animals:
            animals.append({'id': e['id'], 'clip': e.get('clip', 'idle'), 'placement': p})
    entry['props'] = [props[k] for k in sorted(props)]
    entry['animals'] = animals
    entry['cull_m'] = {'trees': CULL_TREES_M, 'props': CULL_PROPS_M}
    return entry


# ---------------------------------------------------------------- trees, props, animals, hero

def prepare_trees(trees_dir, out_dir, materials):
    src = Path(trees_dir) / 'trees.glb'
    if not src.exists():
        print('  trees: %s not found (python3 -c "import build_assets as B; B.export_trees()" in preview/), skipped' % src)
        return None
    g, b = read_glb(src)
    models = {}
    for ni, node in enumerate(g['nodes']):
        name = node.get('name', '')
        if 'mesh' not in node or '_' not in name or not name.startswith('tree'):
            continue
        k_text, part_name = name[4:].split('_', 1)
        if not k_text.isdigit():
            continue
        parts = gather_parts(g, b, lambda i, n, want=ni: name if i == want else None, flat_if_no_normals=False)
        if not parts.get(name):
            continue
        path = Path(out_dir) / 'trees' / (name + '.glb')
        names, tris = write_single_mesh(path, name, parts[name])
        slots = {}
        for m in names:
            spec = TREE_MATERIALS.get(m)
            if spec is None:
                continue
            tex = Path(trees_dir) / spec['texture']
            rel = None
            if tex.exists():
                rel = 'trees/' + tex.name
                shutil.copy2(tex, Path(out_dir) / rel)
            params = {'kind': 'foliage' if spec['foliage'] else 'surface', 'base_color': list(spec['tint']) + [1.0],
                      'roughness': 0.6 if spec['foliage'] else 0.9, 'metallic': 0.0, 'two_sided': True,
                      'textures': {'base': rel} if rel else {}, 'uv_tiling': list(spec['tiling']), 'alpha_cutoff': 0.45}
            slots[m] = materials.add(m, params)
        models.setdefault(int(k_text), {})[part_name] = {'file': 'trees/%s.glb' % name, 'slots': slots, 'triangles': tris}
    return {'models': {str(k): v for k, v in sorted(models.items())}}


def strip_nodes_mesh(gltf, predicate):
    """Removes mesh and skin from the nodes the predicate picks (the data stays in the buffer, unused)."""
    for node in gltf.get('nodes', []):
        if 'mesh' in node and predicate(node.get('name', '')):
            node.pop('mesh', None)
            node.pop('skin', None)


def check_extensions(gltf, path):
    bad = set(gltf.get('extensionsRequired', [])) & {'KHR_mesh_quantization', 'EXT_meshopt_compression', 'KHR_draco_mesh_compression'}
    if bad:
        print('  warning: %s requires %s; the Unreal glTF importer may not read it' % (path, ', '.join(sorted(bad))))


def prepare_props(src_dir, out_dir, wanted):
    cat_file = Path(src_dir) / 'props' / 'catalogue.json'
    if not cat_file.exists():
        return {}, {}
    catalogue = {p['id']: p for p in json.loads(cat_file.read_text()).get('props', [])}
    out = {}
    for pid in sorted(wanted):
        src = Path(src_dir) / 'props' / (pid + '.glb')
        if pid not in catalogue or not src.exists():
            continue
        g, b = read_glb(src)
        check_extensions(g, src)
        lod0 = json.loads(json.dumps(g))
        strip_nodes_mesh(lod0, lambda n: n.endswith('_LOD1'))
        write_glb(Path(out_dir) / 'props' / (pid + '.glb'), lod0, b)
        rec = {'file': 'props/%s.glb' % pid, 'blocks': bool(catalogue[pid].get('blocks'))}
        if any(n.get('name', '').endswith('_LOD1') and 'mesh' in n for n in g.get('nodes', [])):
            lod1 = json.loads(json.dumps(g))
            strip_nodes_mesh(lod1, lambda n: n.endswith('_LOD0'))
            write_glb(Path(out_dir) / 'props' / (pid + '_lod1.glb'), lod1, b)
            rec['lod1'] = 'props/%s_lod1.glb' % pid
            rec['lod1_from_m'] = catalogue[pid].get('lod1_from_m', 8.0)
        out[pid] = rec
    return out, catalogue


def prepare_animals(src_dir, out_dir, wanted):
    cat_file = Path(src_dir) / 'animals' / 'catalogue.json'
    if not cat_file.exists():
        return {}, {}
    catalogue = {a['id']: a for a in json.loads(cat_file.read_text()).get('animals', [])}
    out = {}
    for aid in sorted(wanted):
        src = Path(src_dir) / 'animals' / (aid + '.glb')
        if aid not in catalogue or not src.exists():
            continue
        g, b = read_glb(src)
        check_extensions(g, src)
        strip_nodes_mesh(g, lambda n: n.endswith('_LOD1'))
        write_glb(Path(out_dir) / 'animals' / (aid + '.glb'), g, b)
        clips = sorted(a.get('name') for a in g.get('animations', []) if a.get('name'))
        out[aid] = {'file': 'animals/%s.glb' % aid, 'clips': clips}
    return out, catalogue


def prepare_hero(src_dir, out_dir, hero_id, roster):
    src = Path(src_dir) / 'chars' / hero_id / (hero_id + '.glb')
    if not src.exists():
        print('  hero: %s not found, skipped (the game then shows an invisible capsule)' % src)
        return None
    g, _b = read_glb(src)
    check_extensions(g, src)
    dst = Path(out_dir) / 'hero' / (hero_id + '.glb')
    dst.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(src, dst)
    clips = {}
    anim_file = src.parent / (hero_id + '_anims.json')
    if anim_file.exists():
        clips = json.loads(anim_file.read_text()).get('clips', {})
    else:
        clips = (g.get('scenes', [{}])[0].get('extras', {}) or {}).get('rathayuga_clips', {})
    names = {a.get('name') for a in g.get('animations', [])}
    height_cm = next((c.get('height_cm') for c in roster.get('characters', []) if c.get('id') == hero_id), 176)
    return {'id': hero_id, 'file': 'hero/%s.glb' % hero_id, 'height_m': round(float(height_cm) / 100.0, 3),
            'clips': {k: {'loop': bool(v.get('loop', True)), 'speed': float(v.get('speed', 0.0))} for k, v in sorted(clips.items()) if k in names}}


# ---------------------------------------------------------------- main

def prepare(src, trees_dir, tile_ids, hero_id, out_dir):
    src, out_dir = Path(src), Path(out_dir)
    if out_dir.exists():
        shutil.rmtree(out_dir)
    out_dir.mkdir(parents=True)
    materials = MaterialTable()
    copied = set()
    roster_file = REPO / 'game' / 'characters' / 'roster.json'
    roster = json.loads(roster_file.read_text()) if roster_file.exists() else {}

    # Which props and animals the chosen tiles use.
    want_props, want_animals = set(), set()
    for t in tile_ids:
        pf = src / 'world' / t / ('%s_placements.json' % t)
        if pf.exists():
            for e in json.loads(pf.read_text()).get('life', []):
                (want_props if e.get('type') == 'prop' else want_animals).add(e.get('id'))
    props, cat_props = prepare_props(src, out_dir, want_props)
    animals, cat_animals = prepare_animals(src, out_dir, want_animals)
    trees = prepare_trees(trees_dir, out_dir, materials) if trees_dir else None
    tree_models = {int(k) for k in trees['models']} if trees else set()

    tiles = []
    for t in tile_ids:
        d = src / 'world' / t
        print('tile %s' % t)
        entry = prepare_tile(d, t, out_dir, materials, copied,
                             {k: v for k, v in cat_props.items() if k in props},
                             {k: v for k, v in cat_animals.items() if k in animals}, tree_models)
        if entry:
            tiles.append(entry)

    start = {'x_km': START_X_KM, 'y_km': START_Y_KM, 'z_m': None}
    st = 't_%02d_%02d' % (int(START_X_KM), int(START_Y_KM))
    terrain = src / 'world' / st / ('%s_terrain.glb' % st)
    if terrain.exists():
        h = ground_height(terrain, (START_X_KM % 1.0) * 1000.0, (START_Y_KM % 1.0) * 1000.0)
        start['z_m'] = None if h is None else round(h, 3)

    bundle = {'version': 1, 'about': 'made by unreal/Scripts/prepare_assets.py; read by unreal/Scripts/import_assets.py',
              'axes': 'glTF x = east, y = up, z = -north, metres; tile files tile-local (south-west corner)',
              'tiles': tiles, 'materials': materials.by_key, 'props': props, 'animals': animals, 'trees': trees,
              'hero': prepare_hero(src, out_dir, hero_id, roster) if hero_id else None, 'start': start}
    (out_dir / 'bundle.json').write_text(json.dumps(bundle, indent=1))
    print('bundle: %d tiles, %d materials, %d props, %d animals, trees %s, hero %s -> %s' % (
        len(tiles), len(materials.by_key), len(props), len(animals), 'yes' if trees else 'no',
        bundle['hero']['id'] if bundle['hero'] else 'none', out_dir / 'bundle.json'))
    return bundle


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--src', default=str(REPO / 'pipeline' / 'out'))
    ap.add_argument('--trees', default=str(REPO / 'preview' / 'site' / 'assets' / 'trees'))
    ap.add_argument('--tiles', default='t_08_09,t_09_09')
    ap.add_argument('--hero', default='p_sainik')
    ap.add_argument('--out', default=str(REPO / 'unreal' / 'Saved' / 'RathayugaImport' / 'bundle'))
    a = ap.parse_args(argv)
    tile_ids = [t.strip() for t in a.tiles.split(',') if t.strip()]
    for t in tile_ids:
        if len(t) != 7 or not t.startswith('t_') or not t[2:4].isdigit() or not t[5:7].isdigit():
            ap.error('bad tile id %r (want t_XX_YY)' % t)
    bundle = prepare(a.src, a.trees, tile_ids, a.hero, a.out)
    if not bundle['tiles']:
        print('no tile found under %s/world: nothing to import' % a.src)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
