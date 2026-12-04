"""Checks of the character game files (pipeline/out/chars/<id>/<id>.glb, made by pipeline/char_build.py export_glb):
   - the game skeleton: 55..80 joints in the skin (doc 14 A4: about 60-70 deform bones, plus the prop sockets), the jaw and
     the eyes kept, no face rig bones left;
   - the prop sockets socket_hand_L, socket_hand_R and socket_back are in the skeleton; a character with a bow has its bow
     on the prop_bow bone, in the left hand during bow_draw / bow_hold and on the back in the other clips;
   - cloth (dhoti / skirt, sashes): the longest edge stretch over every frame of walk, run, sprint, sit_cross and the bow
     clips stays under a limit (skinned here in numpy exactly as a game engine does: 4 weights per vertex);
   - looping clips close without a jump and the planted feet do not slide in walk and run;
   - seated (sit_cross) nothing goes through the ground: not the bow on the back, not the long lower garment;
   - the face: eyes keep iris and pupil colour (baked texture, clear outer shell cut out), the skin has its colour
     texture and the brows are a soft-edged hair texture (check_face);
   - the hair: alpha-masked hair cards / shells with a drawn hair texture, at most HAIR_TRIS_MAX triangles, skinned, head
     hair and beards on the head bone (check_hair).
Needs numpy; skips when numpy is missing or no .glb is built.  CHAR_GLB=<file>[,<file>] picks files.
   python3 tests/test_char_export.py            (python3 tests/test_char_export.py --stretch <glb>: print the stretch table)"""
import json, os, struct, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    import numpy as np
except ImportError:
    np = None

BONES_MIN, BONES_MAX = 55, 80
SOCKETS = ('socket_hand_L', 'socket_hand_R', 'socket_back')
STRETCH_CLIPS = ('walk', 'run', 'sprint', 'sit_cross', 'bow_draw')
# (longest edge, 99 % of the edges) stretch limits per clip, as a fraction of the standing length.  A close dhoti cannot
# follow a sprinting stride without stretching (or the legs coming through), so the running limits are wide; the skin
# weights of the first animated .glb files (one per leg, the cloth between the legs torn apart) stretched 25-70 x in walk,
# run, sprint and sit_cross and 4-5 x for 99 % of the edges, the skirt bones bring that to a fifth or less.  Women's long
# skirts are cut flared (lib_outfit 'ghagra'), with room for the legs, and stretch far less (walk under +100 %).
STRETCH_LIM = {'walk': (4.0, 1.0), 'run': (7.0, 2.0), 'sprint': (8.5, 2.5), 'sit_cross': (6.0, 2.5), 'bow_draw': (1.0, 0.3)}
LOWER = ('dhoti', 'skirt', 'waist_sash')                # long lower garments
SLIDE_MAX, SLIDE_MEAN = 0.12, 0.03

# ---------------------------------------------------------------- reading a .glb
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32} if np else {}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

def read_glb(path):
    """(json, accessor reader).  acc(i) -> float array (count, components); normalised integers are scaled to 0..1."""
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n])
    p = 20 + n; blen = struct.unpack('<I', b[p:p + 4])[0]; BIN = b[p + 8:p + 8 + blen]
    cache = {}
    def acc(i):
        if i in cache: return cache[i]
        a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; k = NC[a['type']]; dt = np.dtype(CT[a['componentType']])
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); st = bv.get('byteStride') or k * dt.itemsize
        if st == k * dt.itemsize: out = np.frombuffer(BIN, dt, count=a['count'] * k, offset=off).reshape(a['count'], k)
        else:
            raw = np.frombuffer(BIN, np.uint8, count=st * a['count'], offset=off).reshape(a['count'], st)[:, :k * dt.itemsize]
            out = np.ascontiguousarray(raw).view(dt).reshape(a['count'], k)
        out = out.astype(np.float64)
        if a.get('normalized'): out /= float(np.iinfo(dt).max)
        cache[i] = out
        return out
    return J, acc

def qmat(q):
    x, y, z, w = q / max(np.linalg.norm(q), 1e-12)
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])

def trs(t, r, s):
    M = np.eye(4); M[:3, :3] = qmat(np.asarray(r, float)) * np.asarray(s, float); M[:3, 3] = t; return M

class Glb:
    def __init__(self, path):
        self.path = path; self.J, self.acc = read_glb(path); J = self.J
        self.nodes = J['nodes']; self.parent = {}
        for i, nd in enumerate(self.nodes):
            for c in nd.get('children', []): self.parent[c] = i
        self.rest = [(np.array(nd.get('translation', [0, 0, 0]), float), np.array(nd.get('rotation', [0, 0, 0, 1]), float),
                      np.array(nd.get('scale', [1, 1, 1]), float)) for nd in self.nodes]
        self.byname = {nd.get('name'): i for i, nd in enumerate(self.nodes)}
        self.anims = {a['name']: a for a in J.get('animations', [])}
        ex = J['scenes'][J.get('scene', 0)].get('extras', {})
        self.clips = ex.get('rathayuga_clips', {}); self.info = ex.get('rathayuga_anim', {}); self.extras = ex
        self.skin = J['skins'][0] if J.get('skins') else None
        self.joint_names = [self.nodes[j].get('name') for j in self.skin['joints']] if self.skin else []

    def world(self, pose=None):
        """World matrix of every node for a pose {node: (t, r, s)} (rest where not given)."""
        pose = pose or {}; W = [None] * len(self.nodes)
        def w(i):
            if W[i] is None:
                t, r, s = pose.get(i, self.rest[i]); M = trs(t, r, s)
                W[i] = (w(self.parent[i]) @ M) if i in self.parent else M
            return W[i]
        for i in range(len(self.nodes)): w(i)
        return W

    def channels(self, name):
        a = self.anims[name]; out = []
        for c in a['channels']:
            sm = a['samplers'][c['sampler']]
            out.append((c['target']['node'], c['target']['path'], self.acc(sm['input'])[:, 0], self.acc(sm['output']), sm.get('interpolation', 'LINEAR')))
        return out

    def frames(self, name, fps=30, step=1):
        """Poses of the clip at every frame (linear keys, quaternions normalised): [{node: (t, r, s)}]."""
        ch = self.channels(name); end = max(float(T[-1]) for _, _, T, _, _ in ch)
        ts = np.arange(0, int(round(end * fps)) + 1, step) / fps; poses = [dict() for _ in ts]
        for node, path, T, V, ip in ch:
            if ip == 'CUBICSPLINE': V = V[1::3]
            for k, t in enumerate(ts):
                j = int(np.searchsorted(T, t + 1e-6)) - 1
                if j < 0: v = V[0]
                elif j >= len(T) - 1 or ip == 'STEP': v = V[min(j, len(V) - 1)]
                else:
                    u = (t - T[j]) / max(T[j + 1] - T[j], 1e-9); a, b = V[j], V[j + 1]
                    if path == 'rotation' and a @ b < 0: b = -b
                    v = a * (1 - u) + b * u
                    if path == 'rotation': v = v / np.linalg.norm(v)
                t0, r0, s0 = poses[k].get(node, self.rest[node])
                poses[k][node] = (v, r0, s0) if path == 'translation' else (t0, v, s0) if path == 'rotation' else (t0, r0, v)
        return ts, poses

    def mesh_nodes(self, prefixes=None):
        out = []
        for i, nd in enumerate(self.nodes):
            if 'mesh' in nd and 'skin' in nd and (prefixes is None or nd.get('name', '').split('.')[0].startswith(tuple(prefixes))): out.append(i)
        return out

    def skin_data(self, node):
        """Rest positions, joints, weights and edges of a skinned mesh node (all primitives)."""
        m = self.J['meshes'][self.nodes[node]['mesh']]; Ps, Js, Ws, E = [], [], [], []; base = 0
        for pr in m['primitives']:
            at = pr['attributes']
            if 'JOINTS_0' not in at: continue
            P = self.acc(at['POSITION']); Jn = self.acc(at['JOINTS_0']).astype(int); Wt = self.acc(at['WEIGHTS_0'])
            if 'indices' in pr: idx = self.acc(pr['indices'])[:, 0].astype(np.int64).reshape(-1, 3)
            else: idx = np.arange(len(P)).reshape(-1, 3)
            e = np.r_[idx[:, [0, 1]], idx[:, [1, 2]], idx[:, [2, 0]]]; e.sort(1); E.append(np.unique(e, axis=0) + base)
            Ps.append(P); Js.append(Jn); Ws.append(Wt); base += len(P)
        if not Ps: return None
        W = np.concatenate(Ws); W = W / np.maximum(W.sum(1, keepdims=True), 1e-9)
        return np.concatenate(Ps), np.concatenate(Js), W, np.concatenate(E)

    def joint_mats(self, W):
        ibm = self.acc(self.skin['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)     # column-major
        return np.array([W[j] for j in self.skin['joints']]) @ ibm

    def skinned(self, data, W):
        P, Jn, Wt, _ = data; M = self.joint_mats(W)
        ph = np.c_[P, np.ones(len(P))]; out = np.zeros((len(P), 3))
        for k in range(Jn.shape[1]):
            out += Wt[:, k:k + 1] * np.einsum('nij,nj->ni', M[Jn[:, k]], ph)[:, :3]
        return out

def edge_stretch(g, clips=STRETCH_CLIPS, prefixes=LOWER, min_len=0.005, step=1, ref='idle'):
    """{clip: (max stretch, 99th percentile, worst mesh)} over every frame: stretch = edge length / reference length - 1.
    The reference is the cloth as it was made, standing: the first frame of idle (ref=None: the bind pose).  Edges under
    min_len (5 mm: pleat folds, the cloth's thickness) are left out: their ratio is noise."""
    meshes = []
    W0 = g.world(g.frames(ref, step=1000)[1][0]) if ref in g.anims else g.world()
    for nd in g.mesh_nodes(prefixes):
        d = g.skin_data(nd)
        if d is None: continue
        R = g.skinned(d, W0); E = d[3]; L0 = np.linalg.norm(R[E[:, 0]] - R[E[:, 1]], axis=1); ok = L0 > min_len
        meshes.append((g.nodes[nd].get('name'), d, E[ok], L0[ok]))
    out = {}
    for c in clips:
        if c not in g.anims or not meshes: continue
        _, poses = g.frames(c, step=step if c not in ('sit_cross', 'idle', 'talk', 'bow_hold') else max(step, 6))
        worst, wname, p99 = 0.0, None, 0.0
        for pz in poses:
            W = g.world(pz)
            for name, d, E, L0 in meshes:
                X = g.skinned(d, W); s = np.linalg.norm(X[E[:, 0]] - X[E[:, 1]], axis=1) / L0 - 1
                mx = float(s.max())
                if mx > worst: worst, wname = mx, name
                p99 = max(p99, float(np.percentile(s, 99)))
        out[c] = (worst, p99, wname)
    return out

def foot_slide(points, speed, dt, fwd, up, ground=None, tol=0.001):
    sl = []
    for P in points.values():
        h = P @ up; gr = h.min() if ground is None else ground
        W = P + np.outer(np.arange(len(P)) * dt * speed, fwd)
        for i in range(len(P) - 1):
            if h[i] < gr + tol and h[i + 1] < gr + tol:
                d = (W[i + 1] - W[i]) / dt; d = d - (d @ up) * up; sl.append(float(np.linalg.norm(d)))
    return (max(sl), float(np.mean(sl)), len(sl)) if sl else (0.0, 0.0, 0)

# ---------------------------------------------------------------- checks
fails = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok: fails.append(msg)

def check_glb(path):
    g = Glb(path); cid = os.path.basename(path)[:-4]
    if g.skin is None: check(False, '%s.glb: no skin' % cid); return
    names = g.joint_names; n = len(names)
    if 'rathayuga_sockets' not in g.extras and n > BONES_MAX:
        print('skip  %s.glb: built before the game skeleton (%d joints): rebuild it (python pipeline/char_build.py %s)' % (cid, n, cid)); return
    deform = [b for b in names if b.startswith('DEF-')]
    check(BONES_MIN <= n <= BONES_MAX, '%s.glb: game skeleton of %d joints (%d DEF bones) within %d..%d' % (cid, n, len(deform), BONES_MIN, BONES_MAX))
    face = [b for b in deform if any(k in b for k in ('lid', 'brow', 'cheek', 'nose', 'lip', 'forehead', 'temple', 'ear.', 'tongue', 'teeth'))]
    check(not face, '%s.glb: no face rig bones left%s' % (cid, ' (%s)' % ', '.join(face[:6]) if face else ''))
    check('DEF-jaw_master' in names and 'DEF-eye.L' in names and 'DEF-eye.R' in names, '%s.glb: jaw and both eyes kept for talking' % cid)
    miss = [s for s in SOCKETS if s not in g.byname]
    check(not miss, '%s.glb: prop sockets %s%s' % (cid, ', '.join(SOCKETS), ' (missing %s)' % ', '.join(miss) if miss else ''))
    socks = g.extras.get('rathayuga_sockets', {})
    check(all(s in socks for s in SOCKETS), '%s.glb: sockets documented in the scene extras (rathayuga_sockets)' % cid)
    if not g.anims: print('skip  %s: no animations' % cid); return
    # every joint the mesh uses is weighted somewhere, and weights sum to one
    body = g.mesh_nodes(('mb_male', 'mb_female'))
    if body:
        P, Jn, Wt, _ = g.skin_data(body[0]); used = set(np.unique(Jn[Wt > 0.01]).tolist())
        unused = [names[j] for j in range(n) if j not in used and names[j].startswith('DEF-') and 'helper' not in names[j]]
        check(len(unused) <= 6, '%s.glb: deform bones carry body weights (%d without: %s)' % (cid, len(unused), ', '.join(unused[:8])))
    # bow on the prop bone: in the left hand while drawing, on the back while walking
    if 'prop_bow' in g.byname and 'bow_hold' in g.anims:
        ib, ih, ibk = g.byname['prop_bow'], g.byname['socket_hand_L'], g.byname['socket_back']
        _, ph = g.frames('bow_hold', step=10); _, pw = g.frames('walk', step=8)
        dh = max(float(np.linalg.norm(W[ib][:3, 3] - W[ih][:3, 3])) for W in map(g.world, ph))
        dw = max(float(np.linalg.norm(W[ib][:3, 3] - W[ibk][:3, 3])) for W in map(g.world, pw))
        check(dh < 0.12, '%s.glb: bow in the left hand in bow_hold (grip %.3f m from socket_hand_L)' % (cid, dh))
        check(dw < 0.35, '%s.glb: bow on the back in walk (grip %.3f m from socket_back)' % (cid, dw))
    # seated: the bow on the back and the long lower garment stay above the ground
    if 'sit_cross' in g.anims and body:
        ground = g.skinned(g.skin_data(body[0]), g.world(g.frames('idle', step=1000)[1][0]))[:, 1].min()
        _, ps = g.frames('sit_cross', step=40)
        for pre, tol, what in ((('bow',), 0.01, 'bow on the back'), (('dhoti', 'skirt'), 0.06, 'long lower garment')):
            nds = [nd for nd in g.mesh_nodes(pre) if g.nodes[nd].get('name', '').split('.')[0] in ('bow', 'dhoti', 'skirt')]
            if not nds: continue
            lo = min(float(g.skinned(g.skin_data(nd), g.world(pz))[:, 1].min()) for nd in nds for pz in ps) - ground
            check(lo > -tol, '%s.glb sit_cross: %s above the ground (lowest point %+.3f m)' % (cid, what, lo))
    # cloth stretch
    st = edge_stretch(g)
    if not st: print('skip  %s: no long lower garment' % cid)
    for c, (mx, p99, wn) in st.items():
        lm, lp = STRETCH_LIM[c]
        check(mx < lm and p99 < lp, '%s.glb %s: cloth stretch longest edge %+.0f%% (%s), 99%% of edges under %+.0f%% (limits %d%%, %d%%)'
              % (cid, c, mx * 100, wn, p99 * 100, lm * 100, lp * 100))
    # loops close, feet planted
    for name, meta in g.clips.items():
        if name not in g.anims: continue
        if meta.get('loop'):
            worst = 0.0
            for node, path, T, V, _ in g.channels(name):
                if len(V) < 4: continue
                a0, a1 = V[0], V[-1]
                if path == 'rotation' and float(a0 @ a1) < 0: a1 = -a1
                worst = max(worst, float(np.abs(a0 - a1).max()))
            check(worst < 2e-3, '%s.glb %s: loop closes (largest jump %.4f)' % (cid, name, worst))
    for name in ('walk', 'run', 'sprint'):
        if name not in g.anims or not g.info.get('feet') or not g.clips.get(name, {}).get('speed'): continue
        ts, poses = g.frames(name); rest = g.world(); pts = {}
        for s in 'LR':
            f = g.byname['DEF-foot.' + s]; Ri = np.linalg.inv(rest[f]); Ws = [g.world(pz)[f] @ Ri for pz in poses]
            for k in ('heel', 'ball'):
                p = np.r_[g.info['feet']['%s_%s' % (k, s)], 1.0]; pts[k + s] = np.array([(M @ p)[:3] for M in Ws])
        mx, mean, nn = foot_slide(pts, g.clips[name]['speed'], 1.0 / 30, np.array([0, 0, 1.0]), np.array([0, 1.0, 0]))
        check(nn >= 4 and mx < SLIDE_MAX and mean < SLIDE_MEAN, '%s.glb %s: planted feet slide max %.3f mean %.4f m/s (%d samples)' % (cid, name, mx, mean, nn))

def glb_image(g, tex):
    """Pixels (h, w, channels) of a glb texture, or None without Pillow."""
    try:
        import io
        from PIL import Image
    except ImportError:
        return None
    J = g.J; src = J['textures'][tex['index']]['source']; im = J['images'][src]; bv = J['bufferViews'][im['bufferView']]
    b = open(g.path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; p = 20 + n + 8
    raw = b[p + bv.get('byteOffset', 0):p + bv.get('byteOffset', 0) + bv['byteLength']]
    return np.asarray(Image.open(io.BytesIO(raw))).astype(np.float64) / 255.0

def check_face(path):
    """The face in the game file: the eyes keep their iris and pupil (a baked colour texture with dark and light parts,
    and their clear outer shell cut out, not white over them), the skin has its baked colour texture (lips, cheeks, lids),
    and the brows are hair textures with soft (blended) edges, not dark patches."""
    g = Glb(path); cid = os.path.basename(path)[:-4]
    if 'rathayuga_face' not in g.extras:
        print('skip  %s.glb: built before the face textures: rebuild it (python pipeline/char_build.py %s)' % (cid, cid)); return
    mats = {m.get('name', ''): m for m in g.J.get('materials', [])}
    eye = [m for n, m in mats.items() if n.startswith('Human.high-poly')]
    if not eye: print('skip  %s.glb: no MPFB eyes' % cid); return
    pbr = eye[0].get('pbrMetallicRoughness', {}); tex = pbr.get('baseColorTexture'); fac = pbr.get('baseColorFactor', [1, 1, 1, 1])
    check(tex is not None or max(fac[:3]) < 0.9, '%s.glb: eyes have colour (%s)' % (cid, 'baked texture' if tex else 'factor %s' % fac[:3]))
    if tex is not None:
        px = glb_image(g, tex)
        if px is not None:
            lum = px[..., :3].mean(2); used = lum > 0.03                        # (the unused parts of the texture are black)
            dark = float((used & (lum < 0.3)).sum() / max(used.sum(), 1)); light = float((lum > 0.6).sum() / max(used.sum(), 1))
            check(0.02 < dark < 0.6 and light > 0.3, '%s.glb: eye texture has iris / pupil (%.0f %% dark) and whites (%.0f %% light)' % (cid, dark * 100, light * 100))
    cor = mats.get('eye_cornea_glb')
    check(cor is not None and cor.get('alphaMode') == 'MASK', '%s.glb: the clear outer eye shell is cut out (alpha mask)' % cid)
    body = [m for n, m in mats.items() if n.startswith('Human.body')]
    check(bool(body) and 'baseColorTexture' in body[0].get('pbrMetallicRoughness', {}), '%s.glb: skin colour texture on the body' % cid)
    br = [m for n, m in mats.items() if n.startswith('BrowCard')]
    ok = bool(br) and br[0].get('alphaMode') == 'BLEND' and 'baseColorTexture' in br[0].get('pbrMetallicRoughness', {})
    check(ok, '%s.glb: brows are a hair texture with soft edges (alpha blend)' % cid)
    if ok:
        px = glb_image(g, br[0]['pbrMetallicRoughness']['baseColorTexture'])
        if px is not None and px.shape[-1] == 4:
            a = px[..., 3]; part = float(((a > 0.05) & (a < 0.6)).sum() / max((a > 0.05).sum(), 1))
            check(part > 0.25, '%s.glb: brow texture is hairs with gaps, not a solid patch (%.0f %% of it half see-through)' % (cid, part * 100))

    if g.extras['rathayuga_face'].get('lashes') == 'cards':
        la = [m for n, m in mats.items() if n.startswith('LashCard')]
        check(bool(la) and la[0].get('alphaMode') == 'BLEND', '%s.glb: eyelashes are a lash texture (alpha blend)' % cid)

HAIR_TRIS_MAX = 16000                 # hair cards, shells and cap of one character (aim: about 15k)

def check_hair(path):
    """The hair in the game file is made the way games make it (char_build._hair_proxies): hair cards / shells with a
    texture of drawn hairs in an alpha mask (glTF MASK: no sorting problems, both sides drawn), not the old solid tubes
    and shells; at most HAIR_TRIS_MAX triangles; skinned, the head hair and beards to the head bone only."""
    g = Glb(path); cid = os.path.basename(path)[:-4]; J = g.J
    hair = g.extras.get('rathayuga_face', {}).get('hair')
    if hair is None:
        print('skip  %s.glb: built before the hair cards: rebuild it (python pipeline/char_build.py %s)' % (cid, cid)); return
    if hair == 'none': print('ok    %s.glb: no hair (bald)' % cid); return
    mats = J.get('materials', [])
    hm = {i for i, m in enumerate(mats) if m.get('name', '').startswith('hair_') and m['name'].endswith(('_cards', '_shell'))}
    check(bool(hm), '%s.glb: hair card / shell materials' % cid)
    for i in sorted(hm):
        m = mats[i]; pbr = m.get('pbrMetallicRoughness', {}); tex = pbr.get('baseColorTexture')
        ok = m.get('alphaMode') == 'MASK' and tex is not None and m.get('doubleSided', False)
        check(ok, '%s.glb: %s is alpha-masked (MASK), double-sided, with a hair texture' % (cid, m['name']))
        if ok:
            px = glb_image(g, tex)
            if px is not None:
                check(px.shape[-1] == 4, '%s.glb: %s texture has an alpha channel' % (cid, m['name']))
                if px.shape[-1] == 4:
                    a = px[..., 3] > 0.5; cover = float(a.mean())
                    # hairs with gaps between them: neither empty nor a solid sheet; and the hairs are thin (few wide runs)
                    edges = float(np.abs(np.diff(a.astype(np.int8), axis=1)).mean())
                    check(0.15 < cover < 0.85 and edges > 0.05, '%s.glb: %s texture is drawn hairs (%.0f %% covered, %.2f edges per pixel)' % (cid, m['name'], cover * 100, edges))
    meshes = [(nd, J['meshes'][nd['mesh']]) for nd in J['nodes'] if 'mesh' in nd]
    tris = 0; head = g.joint_names.index('DEF-spine.006') if 'DEF-spine.006' in g.joint_names else None
    old = [me.get('name', '') for _, me in meshes if me.get('name', '').endswith('_glb')
           and me['name'][:-4].split('.')[0] in ('hair', 'beard', 'hair_long', 'hair_wild', 'hair_jata', 'beard_long', 'moustache', 'brow_L', 'brow_R')]
    check(not old, '%s.glb: no old solid hair stand-ins%s' % (cid, (' (%s)' % ', '.join(old)) if old else ''))
    for nd, me in meshes:
        name = me.get('name', '')
        for pr in me['primitives']:
            if pr.get('material') not in hm and not name.startswith('hair_cap_glb'): continue
            n = J['accessors'][pr['indices']]['count'] // 3; tris += n
            check('JOINTS_0' in pr['attributes'] and 'skin' in nd, '%s.glb: %s is skinned to the skeleton' % (cid, name))
            if head is not None and 'JOINTS_0' in pr['attributes'] and not name.startswith(('hair_long', 'hair_wild', 'hair_jata')):
                jt = g.acc(pr['attributes']['JOINTS_0']).astype(int); wt = g.acc(pr['attributes']['WEIGHTS_0'])
                skin_j = J['skins'][nd['skin']]['joints']; names = [J['nodes'][j].get('name') for j in skin_j]
                top = np.array([names[jt[k, np.argmax(wt[k])]] for k in range(len(jt))])
                share = float((top == 'DEF-spine.006').mean())
                check(share > 0.99, '%s.glb: %s follows the head bone (%.0f %% of its vertices)' % (cid, name, share * 100))
    check(0 < tris <= HAIR_TRIS_MAX, '%s.glb: hair %d triangles (at most %d)' % (cid, tris, HAIR_TRIS_MAX))
    if isinstance(hair, dict): check(abs(hair.get('triangles', tris) - tris) <= tris * 0.02 + 10, '%s.glb: hair triangle count matches the scene extras (%s / %d)' % (cid, hair.get('triangles'), tris))

def glb_files():
    glbs = [x for x in (os.environ.get('CHAR_GLB') or '').split(',') if x]
    if glbs: return glbs
    d = os.path.join(REPO, 'pipeline', 'out', 'chars')
    return sorted(os.path.join(d, c, c + '.glb') for c in (os.listdir(d) if os.path.isdir(d) else []) if os.path.exists(os.path.join(d, c, c + '.glb')))

if __name__ == '__main__':
    if np is None:
        print('skip  character export checks: numpy is not installed'); sys.exit(0)
    if len(sys.argv) > 2 and sys.argv[1] == '--stretch':
        for f in sys.argv[2:]:
            g = Glb(f); print(os.path.basename(f), '%d joints' % len(g.joint_names))
            for c, (mx, p99, wn) in edge_stretch(g, clips=('idle', 'walk', 'run', 'sprint', 'carry', 'crouch_walk', 'sit_cross', 'bow_draw', 'bow_hold', 'bow_release', 'talk')).items():
                print('  %-12s max %+6.1f%%  p99 %+5.1f%%  (%s)' % (c, mx * 100, p99 * 100, wn))
        sys.exit(0)
    files = glb_files()
    if not files: print('skip  character export checks: no built character (pipeline/out/chars/<id>/<id>.glb)')
    for f in files:
        try: check_glb(f); check_face(f); check_hair(f)
        except Exception as e:
            import traceback; traceback.print_exc(); check(False, '%s: export check failed: %s' % (f, e))
    print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
    sys.exit(1 if fails else 0)
