"""The skin under a tight garment is left out of a character's .glb (as games do), so it never comes through the cloth.

The blouse is cut from the body's own surface and lies 7 mm over it; with the arm hanging the shoulder bulges through the
sleeve.  char_build.py hides that skin in its pictures only; here the page's copy of the .glb loses those triangles: a
point of the body is covered when a ray from it, outwards along its normal, meets the garment within REACH, and the
covered area is shrunk by ERODE rings, so no gap opens at the garment's edges.  numpy only, no Blender; the file keeps
its size (the triangle list is shortened in place).
usage: python preview/hide_skin.py in.glb out.glb"""
import json, struct, sys
import numpy as np
TIGHT = ('Choli', 'Kavacha'); REACH = 0.03; UNDER = 0.025; ERODE = 1; ISLAND = 120; SINK = 0.009
_T = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; _N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def _read(j, b, base, i):
    c = j['accessors'][i]; v = j['bufferViews'][c['bufferView']]; t = np.dtype(_T[c['componentType']]); n = _N[c['type']]
    o = base + v.get('byteOffset', 0) + c.get('byteOffset', 0); st = v.get('byteStride') or n * t.itemsize
    if st == n * t.itemsize: return np.frombuffer(b, t, c['count'] * n, o).reshape(-1, n).copy()
    return np.stack([np.frombuffer(b, t, n, o + k * st) for k in range(c['count'])])

def _hits(P, D, A, B, C, reach):
    """Which rays P + s D (0 <= s <= reach) meet one of the triangles A B C."""
    e1, e2 = B - A, C - A; out = np.zeros(len(P), bool); mid = (A + B + C) / 3; rad = np.sqrt(np.max([((x - mid) ** 2).sum(1) for x in (A, B, C)], 0))
    for i, (p, d) in enumerate(zip(P, D)):
        near = np.nonzero(((mid - p) ** 2).sum(1) < (rad + reach) ** 2)[0]
        if not len(near): continue
        h = np.cross(d, e2[near]); a = (e1[near] * h).sum(1); ok = np.abs(a) > 1e-12; f = np.where(ok, 1 / np.where(ok, a, 1), 0)
        s = p - A[near]; u = f * (s * h).sum(1); q = np.cross(s, e1[near]); v = f * (q @ d); t = f * (e2[near] * q).sum(1)
        out[i] = bool((ok & (u >= -1e-4) & (v >= -1e-4) & (u + v <= 1.0001) & (t >= 0) & (t <= reach)).any())
    return out

def hide(b):
    """(new bytes, triangles taken out, triangles of the body)"""
    b = bytearray(b); n = struct.unpack_from('<I', b, 12)[0]; j = json.loads(bytes(b[20:20 + n])); base = 28 + n
    name = lambda p: j['materials'][p['material']]['name'] if 'material' in p else ''
    prims = [p for nd in j['nodes'] if 'mesh' in nd and 'skin' in nd for p in j['meshes'][nd['mesh']]['primitives']]
    body = [p for p in prims if name(p).startswith('Human.body')]; tight = [p for p in prims if name(p).startswith(TIGHT)]
    if len(body) != 1 or not tight or 'indices' not in body[0]: return bytes(b), 0, 0
    rd = lambda i: _read(j, b, base, i); at = body[0]['attributes']; P = rd(at['POSITION']).astype(float); N = rd(at['NORMAL']).astype(float); I = rd(body[0]['indices']).reshape(-1, 3).astype(np.int64)
    tri = [rd(p['attributes']['POSITION']).astype(float)[rd(p['indices']).reshape(-1, 3).astype(np.int64)] for p in tight]; tri = np.concatenate(tri)
    lo, hi = tri.reshape(-1, 3).min(0) - REACH, tri.reshape(-1, 3).max(0) + REACH; idx = np.nonzero(((P > lo) & (P < hi)).all(1))[0]
    _, one = np.unique(np.round(P, 5), axis=0, return_inverse=True); one = one.reshape(-1)          # corners split by the texture are one point
    cov = np.zeros(one.max() + 1, bool); cov[one[idx]] = _hits(P[idx] - N[idx] * UNDER, N[idx], tri[:, 0], tri[:, 1], tri[:, 2], REACH + UNDER)
    Q = one[I]
    # a small island of bare skin in the middle of the garment is a place where the skin already lies over the cloth
    lab = np.arange(len(cov)); E = np.concatenate([Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]]); E = E[~cov[E].any(1)]
    while True:
        m = np.minimum(lab[E[:, 0]], lab[E[:, 1]]); new = lab.copy(); np.minimum.at(new, E[:, 0], m); np.minimum.at(new, E[:, 1], m)
        if (new == lab).all(): break
        lab = new
    size = np.bincount(lab, minlength=len(cov)); rim = np.zeros(len(cov), bool); t = cov[Q].any(1) & ~cov[Q].all(1); q = np.unique(Q[t]); rim[lab[q[~cov[q]]]] = True
    cov |= rim[lab] & (size[lab] < ISLAND) & ~cov
    # the skin at the garment's edges, which stays, gives way a little: SINK under the cloth, nothing three rings outside it
    w = cov.astype(float); deg = np.maximum(np.bincount(Q.ravel(), minlength=len(cov)), 1)
    for _ in range(3): a = w[Q].mean(1); w = 0.5 * w + 0.5 * np.bincount(Q.ravel(), np.repeat(a, 3), len(cov)) / deg
    nm = np.stack([np.bincount(one, N[:, k], len(cov)) for k in range(3)], 1); nm /= np.maximum(np.linalg.norm(nm, axis=1, keepdims=True), 1e-9)
    ap = j['accessors'][at['POSITION']]; vp = j['bufferViews'][ap['bufferView']]; new = (P - nm[one] * (SINK * w[one])[:, None]).astype(np.float32)
    assert not vp.get('byteStride') and ap['componentType'] == 5126; o = base + vp.get('byteOffset', 0) + ap.get('byteOffset', 0)
    raw = new.tobytes(); b[o:o + len(raw)] = raw; ap['min'] = [float(x) for x in new.min(0)]; ap['max'] = [float(x) for x in new.max(0)]
    for _ in range(ERODE):
        bare = ~cov[Q]; edge = np.unique(Q[bare.any(1)]); cov[edge] = False
    keep = ~cov[Q].all(1); gone = int((~keep).sum())
    if not gone: return bytes(b), 0, len(I)
    ac = j['accessors'][body[0]['indices']]; assert sum(p.get('indices') == body[0]['indices'] for m in j['meshes'] for p in m['primitives']) == 1
    new = I[keep].astype(_T[ac['componentType']]).tobytes(); o = base + j['bufferViews'][ac['bufferView']].get('byteOffset', 0) + ac.get('byteOffset', 0)
    b[o:o + len(new)] = new; ac['count'] = int(keep.sum()) * 3; ac.pop('min', None); ac.pop('max', None)
    s = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); s += b' ' * (-len(s) % 4); rest = bytes(b[20 + n:])
    return b'glTF' + struct.pack('<II', 2, 20 + len(s) + len(rest)) + struct.pack('<I', len(s)) + b'JSON' + s + rest, gone, len(I)

if __name__ == '__main__':
    out, gone, of = hide(open(sys.argv[1], 'rb').read()); open(sys.argv[2], 'wb').write(out); print(sys.argv[1], 'skin left out: %d of %d triangles' % (gone, of))
