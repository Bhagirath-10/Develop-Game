"""World-space shapes shared by every tile (pure Python, no Blender; tested in tests/test_world.py).

Every tile is built on its own runner, so anything that crosses a tile edge must come out the same in every tile.
Everything here is a function of WORLD coordinates and fixed seeds only:
  * noise2 / fbm2: gradient noise (Perlin style) from an integer hash, in km
  * river_lines:   the rivers of features.rivers as smooth curves: a centripetal Catmull-Rom spline through the data
                   points, sampled every ~20 m, with a gentle meander added by noise along the river (less near
                   settlements, none where a tributary meets its main river), tributary ends snapped onto the main
                   river, width growing smoothly downstream, and rivers that 'sink into the sand' (data: "ends")
                   narrowing to nothing over their last kilometres while a dry sandy bed runs on; a river that would
                   run through a walled town bends round it (its water stays TOWN_CLEAR_KM outside the wall line, so
                   walls, gates and the roads in front of the gates are all on dry land)
  * RiverSet:      those curves with a grid index for fast "how far is the nearest river" questions
  * biome_field:   biome weights per point: the tile grid looked up through a noise-warped position, so biome
                   borders wander and blend instead of following tile edges"""
import math

WATER_Z = 0.65                       # water surface height (m); land is 2 m and more above it, river beds below
STEP_KM = 0.02                       # river curves are sampled about every 20 m

# ================================================================ noise
_G = [(math.cos(2 * math.pi * k / 256 + 0.1), math.sin(2 * math.pi * k / 256 + 0.1)) for k in range(256)]

def _h(ix, iy, seed):
    h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    return (h ^ (h >> 16)) & 255

def noise2(x, y, seed=0):
    """Gradient noise, about -1..1, smooth, one feature per unit."""
    ix, iy = math.floor(x), math.floor(y); fx, fy = x - ix, y - iy
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10); v = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    g = _G[_h(ix, iy, seed)]; a = g[0] * fx + g[1] * fy
    g = _G[_h(ix + 1, iy, seed)]; b = g[0] * (fx - 1) + g[1] * fy
    g = _G[_h(ix, iy + 1, seed)]; c = g[0] * fx + g[1] * (fy - 1)
    g = _G[_h(ix + 1, iy + 1, seed)]; d = g[0] * (fx - 1) + g[1] * (fy - 1)
    return 1.6 * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v)

def fbm2(x, y, seed=0, octaves=3, lac=2.1, gain=0.5):
    s, amp, tot = 0.0, 1.0, 0.0
    for k in range(octaves):
        s += amp * noise2(x, y, seed + 31 * k); tot += amp; x *= lac; y *= lac; amp *= gain
    return s / tot

def smooth(u):
    u = 0.0 if u < 0 else 1.0 if u > 1 else u
    return u * u * (3 - 2 * u)

def str_seed(s):
    h = 2166136261
    for ch in str(s): h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return h & 0xffff

# ================================================================ rivers
def _seg_dist_t(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy), t

def _nearest_on(pts, p):
    """(distance km, index of segment, t, point) of the nearest point of polyline pts to p."""
    best = (1e9, 0, 0.0)
    for i in range(len(pts) - 1):
        d, t = _seg_dist_t(p[0], p[1], pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
        if d < best[0]: best = (d, i, t)
    d, i, t = best; a, b = pts[i], pts[min(i + 1, len(pts) - 1)]
    return d, i, t, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)

def catmull_rom(P, step=STEP_KM):
    """Centripetal Catmull-Rom spline through all points of P, sampled about every `step` km (ends kept exactly)."""
    if len(P) < 2: return list(P)
    ext = [(2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1])] + list(P) + [(2 * P[-1][0] - P[-2][0], 2 * P[-1][1] - P[-2][1])]
    out = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        t0 = 0.0; t1 = t0 + max(1e-6, math.dist(p0, p1)) ** 0.5; t2 = t1 + max(1e-6, math.dist(p1, p2)) ** 0.5; t3 = t2 + max(1e-6, math.dist(p2, p3)) ** 0.5
        n = max(1, int(math.ceil(math.dist(p1, p2) / step)))
        for k in range(n):
            t = t1 + (t2 - t1) * k / n; q = []
            for c in (0, 1):
                a1 = ((t1 - t) * p0[c] + (t - t0) * p1[c]) / (t1 - t0); a2 = ((t2 - t) * p1[c] + (t - t1) * p2[c]) / (t2 - t1)
                a3 = ((t3 - t) * p2[c] + (t - t2) * p3[c]) / (t3 - t2)
                b1 = ((t2 - t) * a1 + (t - t0) * a2) / (t2 - t0); b2 = ((t3 - t) * a2 + (t - t1) * a3) / (t3 - t1)
                q.append(((t2 - t) * b1 + (t - t1) * b2) / (t2 - t1))
            out.append((q[0], q[1]))
    out.append(tuple(P[-1]))
    return out

def _normals(pts):
    out = []
    for i in range(len(pts)):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1.0
        out.append((-dy / L, dx / L))
    return out

def _arclen(pts):
    s = [0.0]
    for a, b in zip(pts, pts[1:]): s.append(s[-1] + math.dist(a, b))
    return s

def _on_edge(p, size):
    return p[0] <= 0.05 or p[1] <= 0.05 or p[0] >= size[0] - 0.05 or p[1] >= size[1] - 0.05

WALLED = ('capital', 'town', 'fort', 'hill_fort', 'city')
SNAP_KM = 0.45                       # a river end this close to a bigger river joins it
WALL_K = 0.82                        # town wall line: a square of half side WALL_K x settlement radius (tile_build.settlement_plan)
TOWN_CLEAR_KM = 0.075                # river water stays this far outside a town wall line (gate road approach: 60 m)

def square_out(p, c, h):
    """Distance (km) from point p to the square of half side h around c (0 inside it)."""
    dx = max(0.0, abs(p[0] - c[0]) - h); dy = max(0.0, abs(p[1] - c[1]) - h)
    return math.hypot(dx, dy)

def _box(vals, k):
    acc = [0.0]
    for o in vals: acc.append(acc[-1] + o)
    n_ = len(vals); return [(acc[min(n_, i + k + 1)] - acc[max(0, i - k)]) / (min(n_, i + k + 1) - max(0, i - k)) for i in range(n_)]

def around_towns(pts, need, towns, snapped=(False, False)):
    """The river curve pts (km) bent round walled towns: wherever point i would be closer than need[i] km to a town's
    wall square, that whole passage is pushed sideways, square to the line through it, to the side that needs the
    smaller push.  The push gets ramps on both sides (a running max, then a box filter twice, so it is never less than
    needed at any point) long enough that the bend stays gentle.  A tributary end that was snapped onto its main river
    is led back onto it (snapped[e] = the main river's curve)."""
    q = [list(p) for p in pts]; n = len(q); moved = False
    for (cx, cy, h) in [t_ for _ in range(4) for t_ in towns]:                 # again: a tributary end led back may
        inz = [square_out(p, (cx, cy), h) < need[i] for i, p in enumerate(q)]    # have come near the town again
        if not any(inz): continue
        i = 0
        while i < n:
            if not inz[i]: i += 1; continue
            a = i
            while i < n and inz[i]: i += 1
            b = i - 1; P0, P1 = q[max(0, a - 1)], q[min(n - 1, b + 1)]
            ux, uy = P1[0] - P0[0], P1[1] - P0[1]; L = math.hypot(ux, uy)
            if L < 1e-9: ux, uy, L = 1.0, 0.0, 1.0
            best = None
            for sg in (1.0, -1.0):
                nx, ny = -uy / L * sg, ux / L * sg; ts = []
                for j in range(a, b + 1):
                    t = 0.0
                    while t < 4.0 and square_out((q[j][0] + nx * t, q[j][1] + ny * t), (cx, cy), h) < need[j]: t += 0.002
                    ts.append(t + 0.002)
                if best is None or max(ts) < max(best[2]): best = (nx, ny, ts)
            nx, ny, ts = best; T = max(ts); k = max(4, int(math.ceil((2.5 * T + 0.1) / STEP_KM / 2)))
            g = [0.0] * n
            for j, t in zip(range(a, b + 1), ts): g[j] = t
            g = [max(g[max(0, j - 2 * k):j + 2 * k + 1]) for j in range(n)]          # running max, then smooth: never below
            g = _box(_box(g, k), k)
            for j in range(n): q[j][0] += nx * g[j]; q[j][1] += ny * g[j]
            moved = True
        S = _arclen(q)
        for e in (0, -1):                                                       # tributary ends back onto their river
            if not snapped[e]: continue
            s_ = _nearest_on(snapped[e], q[e])[3]; cx_, cy_ = s_[0] - q[e][0], s_[1] - q[e][1]
            for j in range(n):
                d = S[j] if e == 0 else S[-1] - S[j]; w = 1.0 - smooth(d / 0.4)
                if w > 0: q[j][0] += cx_ * w; q[j][1] += cy_ * w
    return [tuple(p) for p in q] if moved else pts

def river_lines(W):
    """RiverSet [(id, points km, water width m)] for features.rivers, in data order; .infos[id] = dict(hb=[bed half
    width m], floor=[bed bottom z], edge=[bed edge z], bank=[sandy bank width m], fade=[1 water .. 0 dry]) per point."""
    data = (W.get('features', {}) or {}).get('rivers', []) or W.get('rivers', []) or []
    size = (W.get('map', {}) or {}).get('size_km', [16, 16]); heart = [16.0, 16.0]
    for m in (W.get('map', {}) or {}).get('maps', []) or []:
        if m.get('id') == 'heartland': heart = [float(m['bbox_km'][2]), float(m['bbox_km'][3])]
    setl = [(s['pos_km'][0], s['pos_km'][1], _setl_radius_km(s), str(s.get('kind')) in WALLED) for r in W.get('regions', []) for s in r.get('settlements', []) or [] if s.get('pos_km')]
    towns = [(x, y, r * WALL_K) for x, y, r, walled in setl if walled]
    rows = []
    for k, rv in enumerate(data):
        pts = [tuple(map(float, p[:2])) for p in (rv.get('points') or rv.get('points_km') or [])]
        if len(pts) < 2: continue
        wm = rv.get('width_m', 100); w0, w1 = (float(wm), float(wm)) if isinstance(wm, (int, float)) else (float(wm[0]), float(wm[-1]))
        rows.append((k, rv, pts, w0, w1))
    done, infos = {}, {}                                                         # id -> (raw pts, dense pts); id -> info
    out = {}
    for k, rv, raw, w0, w1 in sorted(rows, key=lambda r: (-max(r[3], r[4]), r[0])):    # big rivers first: tributaries join them
        rid = rv.get('id', 'river%d' % k); seed = str_seed(rid); wmax = max(w0, w1)
        pts = list(raw); snapped = [False, False]
        for e in (0, -1):
            if _on_edge(pts[e], heart) or _on_edge(pts[e], size): continue
            best = None
            for oid, (oraw, odense) in done.items():
                d = _nearest_on(oraw, pts[e])[0]
                if d < SNAP_KM and (best is None or d < best[0]): best = (d, odense)
            if best: pts[e] = _nearest_on(best[1], pts[e])[3]; snapped[e] = best[1]
        base = catmull_rom(pts); S = _arclen(base); L = S[-1] or 1.0; N = _normals(base)
        # meander: offset along the normal by noise of the distance along the river; octave amplitudes kept so that the
        # bends stay wider than the river (no folds); none near snapped ends, little near settlements
        lam = min(2.2, max(0.35, 0.3 + wmax / 300.0)); A = min(0.3, max(0.09, 0.08 + wmax / 2500.0)); half = wmax / 2000.0
        octs = []
        for j, (lf, af) in enumerate(((1.0, 1.0), (1 / 2.3, 0.22), (1 / 5.5, 0.04))):
            lj = lam * lf; octs.append((lj, min(A * af, (lj / math.pi) ** 2 / (5.0 * max(half, 0.03))), seed + 101 * j))
        near_s = [s for s in setl if min(math.dist(s[:2], p) for p in raw[::1]) < s[2] + 3.0] if setl else []
        offs = []
        for i, (p, s) in enumerate(zip(base, S)):
            off = 1.8 * sum(a * noise2(s / lj, 0.5 + 0.37 * j, sd) for j, (lj, a, sd) in enumerate(octs))
            damp = 1.0
            for (sx, sy, sr, walled) in near_s:                                     # walled towns keep their river; a village
                gap = math.hypot(p[0] - sx, p[1] - sy) - sr - half                     # only keeps the river out of its middle
                if walled and gap < 2 * A + 0.15: damp *= smooth((gap - 0.05) / (2 * A + 0.1))
                elif not walled and gap < A: damp *= smooth((gap + 0.6 * sr) / (A + 0.6 * sr))
            offs.append(off * damp)
        kw = max(2, int(round(max(0.06, min(0.4, 1.5 * wmax / 1000.0)) / STEP_KM / 2)))           # smooth the offsets (twice a box filter):
        for _ in range(2):                                                         # no bends tighter than the river allows
            acc = [0.0]
            for o in offs: acc.append(acc[-1] + o)
            n_ = len(offs); offs = [(acc[min(n_, i + kw + 1)] - acc[max(0, i - kw)]) / (min(n_, i + kw + 1) - max(0, i - kw)) for i in range(n_)]
        for i, s in enumerate(S):                                                  # none where a tributary meets its river
            if snapped[0]: offs[i] *= smooth(s / 0.8)
            if snapped[-1]: offs[i] *= smooth((L - s) / 0.8)
        dense = [(p[0] + n[0] * o, p[1] + n[1] * o) for p, n, o in zip(base, N, offs)]
        Sd = _arclen(dense); Ld = Sd[-1] or 1.0                                    # widths along the river: from before the
        if towns:                                                                  # bend round walled towns (so only the curve
            need = [TOWN_CLEAR_KM + (w0 + (w1 - w0) * s / L) * 1.1 / 2000.0 for s in S]     # near the town changes)
            dense = around_towns(dense, need, towns, snapped)
        ends = str(rv.get('ends', '')).lower(); sinks = ('sand' in ends or 'fade' in ends or 'sink' in ends)
        src = not (_on_edge(raw[0], heart) or _on_edge(raw[0], size)) and not snapped[0]
        fade_len = min(2.0, 0.35 * Ld)
        ws, info = [], dict(hb=[], floor=[], edge=[], bank=[], fade=[])
        for s in Sd:
            wr = (w0 + (w1 - w0) * s / Ld) * (1.0 + 0.08 * noise2(s / 1.5, 5.3, seed + 7))
            f = smooth((Ld - s) / fade_len) if sinks else 1.0                     # 1 water .. 0 dry sand at the end
            if src: wr *= 0.35 + 0.65 * smooth(s / 0.4)                              # springs start small
            ww = wr * f; depth = min(4.6, 0.8 + wr / 150.0)
            margin = min(12.0, max(5.0, 0.12 * wr))
            hb = max(ww / 2 + margin * f, 0.35 * wr * (1 - f))
            edge = WATER_Z - 0.05 + 1.0 * (1 - f); floor = edge - (depth * f + 0.5 * (1 - f))
            ws.append(ww); info['hb'].append(hb); info['floor'].append(floor); info['edge'].append(edge)
            info['bank'].append(min(70.0, max(8.0, 0.2 * wr + 8.0)) * (1 + 2.5 * (1 - f)) * (0.25 + 0.75 * smooth((Ld - s) / 0.5) if sinks else 1.0)); info['fade'].append(f)   # dry bed: a wide sand trace
        done[rid] = (raw, dense); out[k] = (rid, dense, ws); infos[rid] = info
    return RiverSet((out[k] for k in sorted(out)), infos)

def _setl_radius_km(s):
    sz = s.get('size')
    if isinstance(sz, (int, float)) and sz > 0: return float(sz) * 0.5
    return {'hamlet': 60, 'village': 130, 'town': 260, 'capital': 520, 'ashrama': 50, 'camp': 150, 'fort': 120}.get(str(s.get('kind')), 120) / 1000.0

class RiverSet(list):
    """A list of rivers (id, pts, widths) with their .infos (see river_lines) and a grid index for nearest-river questions.  Only rivers within
    REACH km of a point are seen (enough for every use: the widest bed plus its bank is below 0.6 km)."""
    CELL = 0.25; REACH = 0.6
    _ix = None
    def __init__(self, rows=(), infos=None):
        super().__init__(rows); self.infos = infos or {}
    def info(self, rid): return self.infos[rid]
    def index(self):
        if self._ix is None:
            ix = {}; C = self.CELL; R = self.REACH
            for r, (rid, pts, ws) in enumerate(self):
                for i in range(len(pts) - 1):
                    a, b = pts[i], pts[i + 1]
                    for cx in range(math.floor((min(a[0], b[0]) - R) / C), math.floor((max(a[0], b[0]) + R) / C) + 1):
                        for cy in range(math.floor((min(a[1], b[1]) - R) / C), math.floor((max(a[1], b[1]) + R) / C) + 1):
                            ix.setdefault((cx, cy), []).append((r, i))
            self._ix = ix
        return self._ix
    def per_river(self, x, y):
        """{river index: (distance km, segment i, t)} for the nearest segment of each river near (x, y) km."""
        out = {}
        for r, i in self.index().get((math.floor(x / self.CELL), math.floor(y / self.CELL)), ()):
            pts = self[r][1]; a, b = pts[i], pts[i + 1]
            dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
            t = 0.0 if L == 0 else max(0.0, min(1.0, ((x - a[0]) * dx + (y - a[1]) * dy) / L))
            d = math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
            o = out.get(r)
            if o is None or d < o[0]: out[r] = (d, i, t)
        return out
    def val(self, r, key, i, t):
        v = self[r][2] if key == 'w' else self.infos[self[r][0]][key]
        return v[i] + (v[i + 1] - v[i]) * t
    def nearest(self, x, y):
        """(distance km, water width m) of the river whose water edge is nearest (inside a river: the one you are
        deepest in), or (1e9, 0)."""
        best = (1e9, 0.0, 1e18)
        for r, (d, i, t) in self.per_river(x, y).items():
            w = self.val(r, 'w', i, t); key = d * 1000.0 - w / 2
            if key < best[2]: best = (d, w, key)
        return best[0], best[1]
    def carve(self, x, y, h):
        """Ground height h (m) with every near river bed cut in: round bed, then a low bank rising to the land."""
        for r, (d, i, t) in self.per_river(x, y).items():
            dm = d * 1000.0; hb = self.val(r, 'hb', i, t); bw = min(150.0, max(25.0, 0.3 * self.val(r, 'w', i, t) + 20.0 + 0.5 * self.val(r, 'bank', i, t)))
            if dm >= hb + bw: continue
            edge = self.val(r, 'edge', i, t)
            if dm < hb: z = self.val(r, 'floor', i, t) + (edge - self.val(r, 'floor', i, t)) * (dm / hb) ** 2
            else: k = smooth((dm - hb) / bw); z = h * k + min(edge, h) * (1 - k)
            if z < h: h = z
        return h
    def banks(self, x, y):
        """(water edge distance m (negative: in the water), sandy bank width m, fade) of the nearest river, or None."""
        best = None
        for r, (d, i, t) in self.per_river(x, y).items():
            e = d * 1000.0 - self.val(r, 'w', i, t) / 2
            if best is None or e < best[0]: best = (e, self.val(r, 'bank', i, t), self.val(r, 'fade', i, t), self.val(r, 'hb', i, t) - self.val(r, 'w', i, t) / 2)
        return best

# ================================================================ biome borders
def warp(wx, wy):
    """World point (km) moved by noise (a broad warp of ~0.35 km and a ragged one of ~0.1 km): biome borders follow the
    moved grid, so they wander instead of running along tile edges."""
    ax = 1.1 * fbm2(wx * 0.38, wy * 0.38, 911, 2); ay = 1.1 * fbm2(wx * 0.38 + 17.3, wy * 0.38 - 5.1, 912, 2)
    bx = 0.3 * fbm2(wx * 1.6, wy * 1.6, 913, 3); by = 0.3 * fbm2(wx * 1.6 - 3.7, wy * 1.6 + 9.2, 914, 3)
    return wx + ax + bx, wy + ay + by

def biome_field(grid, default, K=1.0):
    """weights(x_km, y_km) -> {grid value: weight}: the value of each tile in its middle, blended over ~0.4 km around
    noise-warped tile borders; the same at a point whatever tile asks."""
    def sm(u): return smooth((u - 0.3) / 0.4)
    def weights(wx, wy):
        px, py = warp(wx, wy); fx, fy = px / K - 0.5, py / K - 0.5; i, j = math.floor(fx), math.floor(fy); u, w = sm(fx - i), sm(fy - j); out = {}
        for (a, b, k) in ((i, j, (1 - u) * (1 - w)), (i + 1, j, u * (1 - w)), (i, j + 1, (1 - u) * w), (i + 1, j + 1, u * w)):
            if k <= 0: continue
            g = grid.get((a, b), default); out[g] = out.get(g, 0.0) + k
        return out
    return weights

# ================================================================ water surface
def _clip(poly, box):
    """Sutherland-Hodgman clip of a convex polygon [(x, y, extra...)] to box (x0, y0, x1, y1); extras are interpolated."""
    for c, lim, keep_lo in ((0, box[0], False), (0, box[2], True), (1, box[1], False), (1, box[3], True)):
        if not poly: return poly
        ins = (lambda p: p[c] <= lim) if keep_lo else (lambda p: p[c] >= lim); out = []
        for k in range(len(poly)):
            a, b = poly[k - 1], poly[k]; ia, ib = ins(a), ins(b)
            if ia != ib:
                t = (lim - a[c]) / (b[c] - a[c]); q = [a[m] + (b[m] - a[m]) * t for m in range(len(a))]; q[c] = lim; out.append(tuple(q))
            if ib: out.append(b)
        poly = out
    return poly

LANES = (-1.0, -0.72, -0.4, 0.0, 0.4, 0.72, 1.0)                 # across the water: shore (1) .. middle (0) .. shore

def ribbon(pts, ws, box, min_w=0.6):
    """Water surface of one river as one smooth ribbon (km, widths in m): lines along the river offset along the averaged
    (mitred) normals, folds at tight inner bends removed, cut into lanes across so the water can be shallower at the
    shores, each piece clipped exactly to box, so the ribbons of two neighbour tiles meet on their shared edge.
    Returns polygons [[(x_km, y_km, shore 0..1), ...]] counter-clockwise."""
    N = _normals(pts); lines = []
    for u in LANES:
        side = []
        for p, n, w in zip(pts, N, ws):
            h = u * w / 2000.0; side.append((p[0] + n[0] * h, p[1] + n[1] * h, abs(u)))
        for i in range(1, len(side)):
            tx, ty = N[i][1], -N[i][0]
            if (side[i][0] - side[i - 1][0]) * tx + (side[i][1] - side[i - 1][1]) * ty < 0: side[i] = side[i - 1][:2] + (abs(u),)
        lines.append(side)
    out = []; pad = max(ws) / 1000.0 + 0.05 if ws else 0.05
    for i in range(len(pts) - 1):
        if ws[i] < min_w and ws[i + 1] < min_w: continue
        a, b = pts[i], pts[i + 1]
        if max(a[0], b[0]) + pad < box[0] or min(a[0], b[0]) - pad > box[2] or max(a[1], b[1]) + pad < box[1] or min(a[1], b[1]) - pad > box[3]: continue
        for k in range(len(lines) - 1):
            poly = _clip([lines[k][i], lines[k][i + 1], lines[k + 1][i + 1], lines[k + 1][i]], box)
            if len(poly) < 3: continue
            ar = sum(poly[q - 1][0] * poly[q][1] - poly[q][0] * poly[q - 1][1] for q in range(len(poly)))
            if abs(ar) < 1e-13: continue
            out.append(poly if ar > 0 else poly[::-1])
    return out
