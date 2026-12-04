"""Procedural PBR surface library of the open world (plain Python + numpy + Pillow; no Blender, no downloads).

    python pipeline/pbr_lib.py [out dir]        (default pipeline/out/world/textures; SWATCH=1 also writes a contact sheet)

Every surface of an ancient north-Indian town around 1000 BCE is made here by code, as a tileable set of
  <set>_basecolor.jpg   albedo (sRGB); <set>_basecolor.png when the set has alpha (grass: coverage)
  <set>_normal.jpg      tangent-space normal map, glTF / OpenGL convention (+X = +U, +Y = image up)
  <set>_orm.jpg         R = ambient occlusion, G = roughness, B = metallic (0): the glTF metallicRoughness layout
All arrays are made on a periodic grid (spectral noise by FFT, wrap-around Worley cells and stamps), so every texture
tiles without a seam.  Each set covers SETS[set]['size_m'] metres per repeat; its mean albedo is exactly
SETS[set]['mean'] (linear), so the export can give per-object colour variation as COLOR_0 = palette colour / mean.

Sets (doc: what the user asked for):
  lime_plaster   lime-washed wall: trowel waves, stains, rain streaks, hairline cracks, patches fallen off showing mud brick, repairs
  mud_plaster    mud-plastered wall: hand smears, straw flecks, shrinkage cracks, batches of different mud
  mud_brick      sun-dried brick facing (40 x 20 x 11 cm, mud mortar), worn edges, eroded bricks
  stone          dressed sandstone blocks for palace steps and plinths, chisel marks, lichen
  rampart_earth  rammed-earth rampart: layered lifts, erosion runnels, pebbles, grass tufts
  timber         rough adzed timber: grain, rings, checks (splits), knots
  thatch         layered straw bundles: courses with butt ends, strands down the slope
  clay_tile      curved terracotta roof tiles (pan and cover), overlapping rows
  terracotta     pots: fine clay, wheel lines, chips
  road           packed-earth road: two cart ruts (0.75 m either side of the middle), hoof marks between them,
                 footprints, pebbles, darker damp patches in the ruts
  ground_town    trodden earth of streets and yards: footprints, hoof prints, straw, potsherds, dung, damp patches
  ground_earth   dry open ground: cracked earth, dry grass tufts, pebbles, twigs
  ground_grass   patchy grass (alpha = coverage, laid over the earth)
  ground_mud     wet river-bank mud: puddles (smooth), deep footprints and hoof prints, drier cracked spots
  ground_silt    river sand and silt with ripple marks
  ground_forest  leaf litter and twigs
  crop_field     ploughed furrows with rows of young crop
"""
import math, os, sys
import numpy as np

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(ROOT, 'out', 'world', 'textures')
VERSION = 'pbr-3'

# size_m: metres per repeat; px: texture size; mean: mean linear albedo; alpha: base colour carries coverage
SETS = {
    'lime_plaster':  dict(size_m=2.5, px=1024, mean=(0.60, 0.56, 0.48)),
    'mud_plaster':   dict(size_m=2.5, px=1024, mean=(0.40, 0.30, 0.19)),
    'mud_brick':     dict(size_m=2.0, px=1024, mean=(0.30, 0.215, 0.14)),
    'stone':         dict(size_m=3.0, px=1024, mean=(0.42, 0.33, 0.245)),
    'rampart_earth': dict(size_m=4.0, px=1024, mean=(0.27, 0.205, 0.13)),
    'timber':        dict(size_m=1.5, px=1024, mean=(0.17, 0.115, 0.07)),
    'thatch':        dict(size_m=2.0, px=1024, mean=(0.34, 0.26, 0.13)),
    'clay_tile':     dict(size_m=2.0, px=1024, mean=(0.36, 0.15, 0.075)),
    'terracotta':    dict(size_m=0.8, px=512, mean=(0.40, 0.20, 0.10)),
    'road':          dict(size_m=4.0, px=1024, mean=(0.35, 0.265, 0.165)),
    'ground_town':   dict(size_m=5.0, px=1024, mean=(0.31, 0.225, 0.135)),
    'ground_earth':  dict(size_m=6.0, px=1024, mean=(0.29, 0.21, 0.12)),
    'ground_grass':  dict(size_m=4.0, px=1024, mean=(0.12, 0.155, 0.05), alpha=True),
    'ground_mud':    dict(size_m=5.0, px=1024, mean=(0.10, 0.08, 0.055)),
    'ground_silt':   dict(size_m=6.0, px=1024, mean=(0.40, 0.35, 0.255)),
    'ground_forest': dict(size_m=4.0, px=1024, mean=(0.11, 0.075, 0.04)),
    'crop_field':    dict(size_m=6.0, px=1024, mean=(0.22, 0.18, 0.09)),
}

def files(name):
    """File names of one set: dict(basecolor, normal, orm)."""
    return dict(basecolor=name + ('_basecolor.png' if SETS[name].get('alpha') else '_basecolor.jpg'), normal=name + '_normal.jpg', orm=name + '_orm.jpg')

# ================================================================ periodic building blocks
class Canvas:
    """Helpers on an N x N periodic grid (u right, v down, 0..1)."""
    def __init__(s, N, seed):
        s.N = N; s.R = np.random.default_rng(seed); s.seed = seed
        f = np.fft.fftfreq(N) * N; s.KX, s.KY = np.meshgrid(f, f)
        g = (np.arange(N) + 0.5) / N; s.U, s.V = np.meshgrid(g, g)

    def noise(s, f0, f1, beta=1.0, aniso=(1.0, 1.0), angle=0.0):
        """Gaussian noise, zero mean, unit std, with features between f0 and f1 cycles per tile; amplitude ~ f^-beta.
        aniso=(ax, ay): stretched ax times along u and ay times along v (after turning by angle)."""
        w = s.R.standard_normal((s.N, s.N))
        kx, ky = s.KX, s.KY
        if angle: c, sn = math.cos(angle), math.sin(angle); kx, ky = kx * c + ky * sn, -kx * sn + ky * c
        k = np.sqrt((kx * aniso[0]) ** 2 + (ky * aniso[1]) ** 2); k[0, 0] = 1.0
        amp = k ** -beta * (1 - np.exp(-(k / max(f0, 1e-3)) ** 4)) * np.exp(-(k / f1) ** 2); amp[0, 0] = 0.0
        o = np.real(np.fft.ifft2(np.fft.fft2(w) * amp)); o -= o.mean(); sd = o.std()
        return (o / sd if sd > 0 else o).astype(np.float32)

    def blur(s, a, sigma_px):
        if sigma_px <= 0: return a
        g = np.exp(-2 * (math.pi * sigma_px / s.N) ** 2 * (s.KX ** 2 + s.KY ** 2))
        if a.ndim == 3: return np.stack([s.blur(a[..., k], sigma_px) for k in range(a.shape[2])], -1)
        return np.real(np.fft.ifft2(np.fft.fft2(a) * g)).astype(np.float32)

    def warp(s, a, du, dv):
        """a sampled at (u + du, v + dv) (du, dv in tile units), nearest pixel, periodic."""
        N = s.N; i = (np.round((s.V + dv) * N - 0.5).astype(np.int64)) % N; j = (np.round((s.U + du) * N - 0.5).astype(np.int64)) % N
        return a[i, j]

    def worley(s, cells, jitter=0.9, sx=1.0, sy=1.0):
        """Periodic Worley noise with cells x cells feature points: (F1, F2, id), distances in cell units.
        sx, sy stretch the distance along u / v (sx > 1: cells long along u)."""
        n = cells; N = s.N; P = s.R.random((n, n, 2)) * jitter + (1 - jitter) / 2
        gu, gv = s.U * n, s.V * n; ci, cj = np.floor(gv).astype(np.int64), np.floor(gu).astype(np.int64)
        F1 = np.full((N, N), 9.0, np.float32); F2 = np.full((N, N), 9.0, np.float32); ID = np.zeros((N, N), np.int64)
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                ii, jj = ci + di, cj + dj; p = P[ii % n, jj % n]
                du = (jj + p[..., 0] - gu) / sx; dv = (ii + p[..., 1] - gv) / sy; d = np.sqrt(du * du + dv * dv).astype(np.float32)
                idv = (ii % n) * n + (jj % n)
                m1 = d < F1; F2 = np.where(m1, F1, np.minimum(F2, d)); ID = np.where(m1, idv, ID); F1 = np.where(m1, d, F1)
        return F1, F2, ID

    def stamp(s, canvas, x, y, r_px, fn, op='add', **kw):
        """Evaluates fn(lx, ly, **kw) (local pixel offsets from the centre, before turning) on a square window of
        half size r_px around tile point (x, y) in 0..1, wrapping round the edges, and combines it into canvas."""
        N = s.N; cx, cy = x * N, y * N; r = int(math.ceil(r_px)) + 1
        cols = np.arange(int(cx) - r, int(cx) + r + 1); rows = np.arange(int(cy) - r, int(cy) + r + 1)
        lx = (cols + 0.5 - cx)[None, :].repeat(len(rows), 0); ly = (rows + 0.5 - cy)[:, None].repeat(len(cols), 1)
        val = fn(lx, ly, **kw); ix = np.ix_(rows % N, cols % N)
        if val is None: return
        if op == 'add': canvas[ix] += val
        elif op == 'max': canvas[ix] = np.maximum(canvas[ix], val)
        elif op == 'min': canvas[ix] = np.minimum(canvas[ix], val)
        elif op == 'mul': canvas[ix] *= val

def rot(lx, ly, a):
    c, sn = math.cos(a), math.sin(a); return lx * c + ly * sn, -lx * sn + ly * c

def sstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0); return t * t * (3 - 2 * t)

def lerp(a, b, t):
    t = np.asarray(t, np.float32)
    if np.ndim(a) and np.shape(a)[-1] == 3 and t.ndim == 2: t = t[..., None]
    elif np.ndim(b) and np.shape(b)[-1] == 3 and t.ndim == 2: t = t[..., None]
    return a + (np.asarray(b, np.float32) - a) * t

def col(c, shape):
    return np.broadcast_to(np.array(c, np.float32), shape + (3,)).copy()

# ---------------------------------------------------------------- stamp shapes (heights in metres; lx, ly in px)
def sh_pebble(lx, ly, r, ang, depth, ecc=0.7):
    a, b = rot(lx, ly, ang); d = (a / r) ** 2 + (b / (r * ecc)) ** 2
    return np.where(d < 1, depth * np.sqrt(np.clip(1 - d, 0, 1)), 0.0).astype(np.float32)

def sh_disc(lx, ly, r, soft=1.0):
    d = np.sqrt(lx * lx + ly * ly); return (1 - sstep(r - soft, r + soft, d)).astype(np.float32)

def sh_foot(lx, ly, L, ang, depth, side=1):
    """A bare footprint, L px long, toes towards +y after turning: heel and ball as soft ellipses, toes as dots."""
    a, b = rot(lx, ly, ang); a = a * side
    heel = ((a - 0.02 * L) / (0.15 * L)) ** 2 + ((b + 0.30 * L) / (0.17 * L)) ** 2
    ball = ((a + 0.03 * L) / (0.20 * L)) ** 2 + ((b - 0.12 * L) / (0.22 * L)) ** 2
    arch = ((a - 0.08 * L) / (0.07 * L)) ** 2 + ((b + 0.05 * L) / (0.22 * L)) ** 2
    m = np.maximum.reduce([1 - sstep(0.6, 1.0, heel), 1 - sstep(0.6, 1.0, ball), 0.8 * (1 - sstep(0.5, 1.0, arch))])
    for k, (tx, ty, tr) in enumerate([(-0.13, 0.40, 0.065), (-0.03, 0.43, 0.05), (0.05, 0.42, 0.045), (0.11, 0.39, 0.04), (0.16, 0.35, 0.035)]):
        d = ((a - tx * L) ** 2 + (b - ty * L) ** 2) / (tr * L) ** 2; m = np.maximum(m, 1 - sstep(0.5, 1.0, d))
    rim = (1 - sstep(0.9, 1.3, np.minimum(heel, ball))) - (1 - sstep(0.6, 1.0, np.minimum(heel, ball)))
    return (-depth * m + 0.25 * depth * np.clip(rim, 0, 1)).astype(np.float32)

def sh_hoof(lx, ly, r, ang, depth):
    """A cloven hoof print (cattle): two half-moon pits side by side."""
    a, b = rot(lx, ly, ang); out = np.zeros_like(a, dtype=np.float32)
    for sx in (-1, 1):
        d = ((a - sx * 0.42 * r) / (0.38 * r)) ** 2 + (b / (0.75 * r)) ** 2
        out = np.minimum(out, -depth * (1 - sstep(0.5, 1.0, d)))
    return out

def sh_stroke(lx, ly, L, w, ang, val=1.0, taper=True):
    a, b = rot(lx, ly, ang); t = np.clip(b / L + 0.5, 0, 1); ww = w * (1 - 0.7 * t) if taper else w
    m = (1 - sstep(0.45, 0.5 + 0.5 / max(L, 1), np.abs(b / L))) * (1 - sstep(0.5 * ww, 0.5 * ww + 0.8, np.abs(a)))
    return (val * m).astype(np.float32)

def sh_leaf(lx, ly, L, ang):
    a, b = rot(lx, ly, ang); d = (a / (0.32 * L)) ** 2 + (b / (0.5 * L)) ** 2 + 0.25 * (b / L) * (a / (0.32 * L)) ** 2
    return (1 - sstep(0.75, 1.0, d)).astype(np.float32)

# ================================================================ finishing
def normal_from_height(h, size_m, strength=1.0):
    N = h.shape[0]; px = size_m / N
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px)
    n = np.stack([-dx * strength, dy * strength, np.ones_like(h)], -1)      # +Y = image up (row 0)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)

def cavity_ao(C, h, size_m, radii_m=(0.01, 0.04, 0.15), k=6.0):
    """Ambient occlusion from the height field: how far a point lies below its blurred surroundings, at a few radii."""
    px = size_m / C.N; ao = np.ones_like(h)
    for r in radii_m:
        d = np.clip(C.blur(h, r / px) - h, 0, None); ao *= np.exp(-k * d / r * 0.35)
    return np.clip(ao, 0.0, 1.0)

def to_srgb(x):
    x = np.clip(x, 0, 1); return np.where(x <= 0.0031308, x * 12.92, 1.055 * np.power(x, 1 / 2.4) - 0.055)

def finish(name, C, alb, h, rough, ao=None, alpha=None, nstrength=1.0, ao_mul=1.0):
    """Normalises the albedo to the set's mean colour and returns the three images (uint8 arrays)."""
    S = SETS[name]; mean = np.array(S['mean'], np.float32)
    w = alpha[..., None] if alpha is not None else 1.0
    m = (alb * w).reshape(-1, 3).sum(0) / (np.sum(w) * 1.0 if alpha is not None else alb.shape[0] * alb.shape[1])
    alb = np.clip(alb * (mean / np.maximum(m, 1e-4)), 0, 1)
    cav = cavity_ao(C, h, S['size_m'])
    ao = cav if ao is None else cav * ao
    ao = 1 - (1 - ao) * ao_mul
    alb = alb * (0.55 + 0.45 * ao[..., None])                              # baked shadow in creases (games do this too)
    nrm = normal_from_height(h, S['size_m'], nstrength)
    base = (to_srgb(alb) * 255 + 0.5).astype(np.uint8)
    if alpha is not None: base = np.concatenate([base, (np.clip(alpha, 0, 1)[..., None] * 255 + 0.5).astype(np.uint8)], -1)
    nm = ((nrm * 0.5 + 0.5) * 255 + 0.5).astype(np.uint8)
    orm = np.stack([np.clip(ao, 0, 1), np.clip(rough, 0.03, 1), np.zeros_like(ao)], -1)
    return base, nm, (orm * 255 + 0.5).astype(np.uint8)

# ================================================================ the sets
def scatter(C, n, fn, canvas, rmax, op='add', **kw):
    """n stamps of fn at random places; kw values that are callables are drawn per stamp (fn(R))."""
    for _ in range(n):
        args = {k: (v(C.R) if callable(v) else v) for k, v in kw.items()}
        C.stamp(canvas, C.R.random(), C.R.random(), rmax(args) if callable(rmax) else rmax, fn, op, **args)

def brick_field(C, rows, cols, offset=0.5, mortar=0.012, size_m=2.0, jitter=0.0):
    """Running-bond bricks: returns (inside 0..1 with soft worn edges, edge distance in m, brick id)."""
    N = C.N; v = C.V * rows; r = np.floor(v); fv = v - r
    u = C.U * cols + offset * (r % 2) + jitter * C.R.random(rows)[r.astype(int) % rows]; c = np.floor(u); fu = u - c
    bw, bh = size_m / cols, size_m / rows
    du = np.minimum(fu, 1 - fu) * bw; dv = np.minimum(fv, 1 - fv) * bh; d = np.minimum(du, dv)
    ident = (r.astype(np.int64) % rows) * 1000 + (c.astype(np.int64) % cols)
    return d, ident

def per_id(C, ident, lo, hi):
    """A random value per id (same for every pixel of one brick / block)."""
    u, inv = np.unique(ident, return_inverse=True); vals = C.R.uniform(lo, hi, len(u)).astype(np.float32)
    return vals[inv].reshape(ident.shape)

def make_lime_plaster(name):
    S = SETS[name]; C = Canvas(S['px'], 101); sz = S['size_m']
    h = 0.0015 * C.noise(1.5, 30, 1.3) + 0.0004 * C.noise(30, 300, 0.6) + 0.00012 * C.noise(150, 500, 0.2)
    trowel = C.noise(3, 25, 1.0, aniso=(1, 2.5), angle=0.5); h += 0.0006 * np.abs(trowel)
    a = col((1.0, 0.97, 0.90), h.shape)
    a *= (1 + 0.05 * C.noise(2, 20, 1.0))[..., None]
    stain = sstep(0.3, 1.8, C.noise(1, 8, 1.2) + 0.3 * C.noise(8, 40))
    a = lerp(a, a * np.array([0.82, 0.72, 0.55], np.float32), stain * 0.55)
    streak = sstep(0.2, 2.2, C.noise(4, 60, 0.8, aniso=(1, 12)) + 0.4 * C.noise(1, 6)); a = lerp(a, a * np.array([0.62, 0.58, 0.53], np.float32), streak * 0.5)
    rough = 0.82 + 0.06 * C.noise(4, 60)
    # repairs: newer, whiter, smoother lime over old
    rep = sstep(1.0, 1.15, C.noise(1.5, 10, 1.4) + 0.25 * C.noise(10, 80)); a = lerp(a, np.array([1.06, 1.04, 0.98], np.float32) * (1 + 0.03 * C.noise(5, 60))[..., None], rep * 0.8)
    h += 0.0008 * rep; rough = lerp(rough, 0.7, rep)
    # cracks: hairlines along Worley cell borders, only where a mask allows
    F1, F2, _ = C.worley(7); e = F2 - F1; e = e + 0.04 * C.warp(C.noise(10, 80), 0, 0)
    crack = (1 - sstep(0.0, 0.025, e)) * sstep(0.3, 1.2, C.noise(2, 12, 1.1))
    crack = np.maximum(crack, (1 - sstep(0.0, 0.012, F2 - F1 + 0.02 * C.noise(30, 200))) * sstep(0.8, 1.6, C.noise(3, 18)))
    h -= 0.0015 * crack; a *= (1 - 0.55 * crack)[..., None]
    # plaster fallen off: mud brick below, with a raised broken lip round the hole
    hole_n = C.noise(0.8, 8, 1.4) + 0.3 * C.noise(8, 120, 0.8)
    hole = sstep(2.35, 2.45, hole_n); lip = sstep(2.05, 2.35, hole_n) * (1 - hole)
    d, ident = brick_field(C, 22, 6, size_m=sz); mortar = 1 - sstep(0.004, 0.012, d)
    brick = col((0.62, 0.47, 0.32), h.shape) * per_id(C, ident, 0.8, 1.15)[..., None] * (1 + 0.12 * C.noise(20, 200))[..., None]
    brick = lerp(brick, np.array([0.48, 0.38, 0.28], np.float32), mortar)
    a = lerp(a, brick, hole); a = lerp(a, a * 0.9, lip)
    h = h * (1 - hole) + hole * (-0.012 - 0.004 * mortar + 0.002 * C.noise(20, 200)) + 0.001 * lip
    rough = lerp(rough, 0.95, hole)
    return finish(name, C, a, h, rough, nstrength=1.0)

def make_mud_plaster(name):
    S = SETS[name]; C = Canvas(S['px'], 102); sz = S['size_m']
    du, dv = 0.03 * C.noise(1, 6, 1.2), 0.03 * C.noise(1, 6, 1.2)
    smear = C.warp(C.noise(4, 40, 1.0, aniso=(1, 3), angle=0.8), du, dv) + 0.6 * C.warp(C.noise(4, 40, 1.0, aniso=(3, 1), angle=-0.4), dv, du)
    h = 0.0025 * C.noise(1, 20, 1.3) + 0.0012 * smear + 0.0004 * C.noise(40, 400, 0.5)
    batch = C.noise(0.8, 5, 1.2)
    a = lerp(col((1.0, 0.93, 0.85), h.shape), col((0.86, 0.80, 0.74), h.shape), sstep(-0.8, 0.8, batch))
    a *= (1 + 0.07 * C.noise(3, 40, 1.0) + 0.05 * smear / 2)[..., None]
    a = lerp(a, a * np.array([0.72, 0.68, 0.64], np.float32), 0.6 * sstep(0.5, 2.5, C.noise(3, 50, 0.8, aniso=(1, 10))))   # rain marks
    rough = 0.9 + 0.04 * C.noise(4, 80)
    straw = np.zeros_like(h)
    scatter(C, 2600, lambda lx, ly, L, w, ang: sh_stroke(lx, ly, L, w, ang, 1.0, taper=False), straw, lambda k: k['L'] * 0.6 + 2,
            L=lambda R: R.uniform(4, 16), w=lambda R: R.uniform(0.6, 1.4), ang=lambda R: R.uniform(0, math.pi))
    straw = np.clip(straw, 0, 1) * sstep(-1.0, 0.5, C.noise(2, 20)); a = lerp(a, np.array([1.45, 1.25, 0.85], np.float32), 0.55 * straw); h += 0.0003 * straw
    F1, F2, _ = C.worley(16); e = F2 - F1 + 0.05 * C.noise(15, 120)
    crack = (1 - sstep(0.0, 0.05, e)) * sstep(0.0, 1.0, C.noise(1.5, 10, 1.1))
    F1b, F2b, _ = C.worley(5); crack = np.maximum(crack, (1 - sstep(0.0, 0.02, F2b - F1b + 0.03 * C.noise(10, 100))) * sstep(0.6, 1.3, C.noise(2, 10)))
    h -= 0.002 * crack; a *= (1 - 0.45 * crack)[..., None]
    flake = sstep(1.9, 2.0, C.noise(2, 20, 1.2) + 0.3 * C.noise(20, 150)); h -= 0.004 * flake; a = lerp(a, a * 0.82, flake)
    return finish(name, C, a, h, rough)

def make_mud_brick(name):
    S = SETS[name]; C = Canvas(S['px'], 103); sz = S['size_m']
    d, ident = brick_field(C, 18, 5, size_m=sz); wv = 0.006 * C.noise(4, 60, 1.0)
    d = d + wv; inside = sstep(0.006, 0.02, d)
    pillow = np.sqrt(np.clip(d / 0.03, 0, 1)) * 0.006
    tone = per_id(C, ident, 0.0, 1.0); erode = per_id(C, ident, 0.0, 1.0)
    a = lerp(col((1.0, 0.86, 0.66), d.shape), col((0.82, 0.62, 0.45), d.shape), tone)
    a *= (1 + 0.10 * C.noise(4, 80, 0.8) + 0.06 * C.noise(60, 400, 0.4))[..., None]
    eroded = (erode > 0.82).astype(np.float32) * sstep(-0.3, 0.6, C.noise(3, 30))
    h = inside * (pillow + 0.0015 * C.noise(20, 300, 0.6)) - 0.008 * (1 - inside) - eroded * (0.01 + 0.005 * C.noise(10, 200))
    mortar = np.array([0.80, 0.70, 0.58], np.float32); a = lerp(mortar * (1 + 0.1 * C.noise(10, 200))[..., None] * np.ones_like(a), a, inside)
    a = lerp(a, a * 0.85, eroded * 0.7)
    a = lerp(a, a * np.array([0.7, 0.66, 0.62], np.float32), 0.5 * sstep(0.4, 2.4, C.noise(3, 50, 0.8, aniso=(1, 10))))
    salt = sstep(1.6, 2.4, C.noise(2, 30)) * (1 - inside * 0.5); a = lerp(a, np.array([1.2, 1.15, 1.05], np.float32), 0.35 * salt)
    rough = 0.92 - 0.04 * inside
    return finish(name, C, a, h, rough)

def make_stone(name):
    S = SETS[name]; C = Canvas(S['px'], 104); sz = S['size_m']; N = C.N
    heights = C.R.uniform(0.7, 1.3, 7); heights = heights / heights.sum()
    edges = np.concatenate([[0], np.cumsum(heights)]); row = np.searchsorted(edges, C.V[:, 0], side='right') - 1
    fv = (C.V[:, 0] - edges[row]) / heights[row]; ident = np.zeros((N, N), np.int64); du = np.zeros((N, N), np.float32)
    for r in range(7):
        k = C.R.integers(3, 6); L = C.R.uniform(0.6, 1.4, k); L = L / L.sum(); off = C.R.random()
        e = np.concatenate([[0], np.cumsum(L)]); rr = row == r
        uu = (C.U[rr] + off) % 1.0; ci = np.searchsorted(e, uu, side='right') - 1
        ident[rr] = r * 100 + ci; du[rr] = np.minimum(uu - e[ci], e[ci + 1] - uu) * sz
    dv = (np.minimum(fv, 1 - fv) * heights[row] * sz)[:, None].repeat(N, 1)
    d = np.minimum(du, dv) + 0.004 * C.noise(6, 80)
    inside = sstep(0.003, 0.012, d)
    tone = per_id(C, ident, 0, 1)
    a = lerp(col((1.0, 0.88, 0.74), d.shape), col((0.92, 0.74, 0.64), d.shape), tone)        # buff and pinkish sandstone
    bed = np.sin(2 * math.pi * (C.V * 40 + 0.4 * C.noise(1, 8))) * 0.5 + 0.5
    a *= (1 + 0.06 * C.noise(3, 50) + 0.04 * (bed - 0.5) + 0.05 * C.noise(80, 500, 0.3))[..., None]
    chisel = np.abs(C.noise(30, 200, 0.6, aniso=(6, 1), angle=0.6)); h = inside * (0.002 * C.noise(2, 20, 1.2) + 0.0006 * chisel + 0.0002 * C.noise(150, 500, 0.2)) - 0.006 * (1 - inside)
    edge_wear = (1 - sstep(0.004, 0.03, d)) * inside; h -= 0.002 * edge_wear * (0.5 + 0.5 * C.noise(10, 100))
    lichen = sstep(1.3, 2.0, C.noise(2, 25, 1.0) + 0.5 * C.noise(25, 200)); a = lerp(a, np.array([0.45, 0.45, 0.38], np.float32), 0.6 * lichen)
    dirt = sstep(0.5, 2.0, C.noise(1, 10)); a = lerp(a, a * np.array([0.75, 0.70, 0.62], np.float32), 0.5 * dirt)
    a = lerp(np.array([0.5, 0.44, 0.38], np.float32) * np.ones_like(a), a, inside)
    rough = 0.78 + 0.08 * C.noise(4, 80) + 0.1 * (1 - inside)
    return finish(name, C, a, h, rough)

def make_rampart_earth(name):
    S = SETS[name]; C = Canvas(S['px'], 105); sz = S['size_m']
    lift_n = 14; lv = C.V * lift_n + 0.15 * C.noise(1, 6, 1.0); lift = np.floor(lv); fl = lv - lift
    tone = (np.sin(lift * 2.3) * 0.5 + 0.5).astype(np.float32)
    a = lerp(col((1.0, 0.86, 0.68), C.U.shape), col((0.84, 0.72, 0.56), C.U.shape), tone)
    h = 0.004 * sstep(0.0, 0.15, fl) - 0.003 * fl                                            # each rammed lift a small step
    runnel = C.noise(4, 60, 0.9, aniso=(1, 9)); h -= 0.01 * sstep(0.6, 2.2, runnel); a = lerp(a, a * 0.8, 0.5 * sstep(0.6, 2.2, runnel))
    h += 0.006 * C.noise(1, 20, 1.2) + 0.0015 * C.noise(30, 300, 0.6)
    a *= (1 + 0.08 * C.noise(2, 40))[..., None]
    peb = np.zeros_like(h)
    scatter(C, 900, sh_pebble, peb, lambda k: k['r'] + 2, r=lambda R: R.uniform(1.5, 6), ang=lambda R: R.uniform(0, 3.14), depth=lambda R: R.uniform(0.002, 0.008))
    pm = sstep(0.0005, 0.002, peb); h += peb; a = lerp(a, np.array([0.95, 0.9, 0.85], np.float32) * (1 + 0.1 * C.noise(40, 400))[..., None], pm * 0.7)
    tuft = sstep(0.9, 1.7, C.noise(2, 16, 1.1)); grass = np.zeros_like(h)
    scatter(C, 2500, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 1.2, ang), grass, lambda k: k['L'] * 0.6 + 2, L=lambda R: R.uniform(6, 20), ang=lambda R: R.uniform(-0.6, 0.6))
    g = np.clip(grass, 0, 1) * tuft; a = lerp(a, np.array([0.55, 0.62, 0.25], np.float32), 0.7 * g); h += 0.002 * g
    rough = 0.94 - 0.05 * g
    return finish(name, C, a, h, rough)

def make_timber(name):
    S = SETS[name]; C = Canvas(S['px'], 106); sz = S['size_m']
    warp = 0.05 * C.noise(1, 6, 1.2, aniso=(1, 4))
    rings = np.sin(2 * math.pi * (C.U * 26 + 2.5 * warp + 0.6 * C.noise(1, 10, 1.0, aniso=(1, 6)))) * 0.5 + 0.5
    grain = C.noise(20, 400, 0.7, aniso=(1, 25)); fine = C.noise(60, 500, 0.4, aniso=(1, 40))
    h = 0.0012 * rings ** 3 + 0.0006 * grain + 0.0002 * fine + 0.003 * C.noise(1, 8, 1.2, aniso=(3, 1))   # adze waves across the grain
    a = lerp(col((0.95, 0.88, 0.78), h.shape), col((0.72, 0.62, 0.52), h.shape), rings ** 2) * (1 + 0.08 * grain)[..., None]
    grey = sstep(-0.5, 1.5, C.noise(1, 8, 1.0, aniso=(1, 4))); a = lerp(a, a.mean(-1, keepdims=True) * np.array([1.05, 1.02, 1.0], np.float32) * 1.2, 0.45 * grey)   # sun-greyed
    check = sstep(2.1, 2.8, C.noise(6, 200, 0.6, aniso=(1, 60))) ; h -= 0.004 * check; a *= (1 - 0.7 * check)[..., None]
    knots = np.zeros_like(h)
    for _ in range(5):
        x, y, r = C.R.random(), C.R.random(), C.R.uniform(6, 16)
        C.stamp(knots, x, y, r * 2.5, lambda lx, ly, r: np.exp(-((lx / r) ** 2 + (ly / (1.6 * r)) ** 2)).astype(np.float32), 'max', r=r)
    a *= (1 - 0.5 * knots)[..., None]; h += 0.0015 * knots
    rough = 0.82 - 0.05 * rings + 0.1 * check
    return finish(name, C, a, h, rough, nstrength=1.2)

def make_thatch(name):
    S = SETS[name]; C = Canvas(S['px'], 107); sz = S['size_m']; courses = 8
    lv = C.V * courses + 0.16 * C.noise(3, 60, 0.7) + 0.15 * C.noise(1, 4, 1.0); k = np.floor(lv); f = lv - k   # f: 0 top of a course .. 1 its butt edge
    strands = C.noise(60, 512, 0.25, aniso=(1, 30)); clumps = C.noise(6, 60, 0.8, aniso=(1, 8))
    h = 0.018 * f ** 1.5 + 0.006 * strands + 0.006 * clumps - 0.02 * sstep(0.92, 1.0, f) * 0
    butt = sstep(0.82, 1.0, f); h += 0.004 * butt * C.noise(80, 500, 0.3, aniso=(2, 1))
    a = lerp(col((0.95, 0.88, 0.72), h.shape), col((0.70, 0.64, 0.55), h.shape), sstep(-1, 1.2, clumps))   # golden to grey straw
    a *= (1 + 0.24 * strands + 0.1 * C.noise(80, 500, 0.3))[..., None]
    a = lerp(a, a * 0.78, butt * 0.5)                                                       # cut butt ends darker
    rot_ = sstep(0.8, 2.2, C.noise(1, 10, 1.1) + 0.3 * clumps); a = lerp(a, np.array([0.45, 0.42, 0.36], np.float32) * np.ones_like(a), 0.55 * rot_)
    moss = sstep(1.6, 2.4, C.noise(1, 12, 1.1)); a = lerp(a, np.array([0.38, 0.42, 0.22], np.float32) * np.ones_like(a), 0.45 * moss)
    ao = 0.7 + 0.3 * sstep(0.0, 0.3, f)                                                  # under the course above: dark
    rough = 0.9 + 0.05 * strands
    return finish(name, C, a, h, rough, ao=ao, nstrength=0.8)

def make_clay_tile(name):
    S = SETS[name]; C = Canvas(S['px'], 108); sz = S['size_m']; cols, rows = 10, 6
    u = C.U * cols; ci = np.floor(u); fu = u - ci
    lv = C.V * rows + 0.03 * C.noise(1, 10); ri = np.floor(lv); fv = lv - ri
    cover = (ci % 2 == 1); prof = np.sin(math.pi * fu)
    h = np.where(cover, 0.035 * prof, -0.02 * prof) + 0.02 * fv
    ident = (ri.astype(np.int64) % rows) * 100 + (ci.astype(np.int64) % cols)
    tone = per_id(C, ident, 0, 1)
    a = lerp(col((1.0, 0.82, 0.72), h.shape), col((0.78, 0.55, 0.45), h.shape), tone)
    a *= (1 + 0.08 * C.noise(4, 60) + 0.04 * C.noise(100, 500, 0.3))[..., None]
    lip = sstep(0.9, 1.0, fv); a = lerp(a, a * 0.55, lip * cover); a = lerp(a, a * 0.45, (~cover) * (1 - sstep(0.0, 0.25, prof)))
    lichen = sstep(1.4, 2.2, C.noise(2, 30)); a = lerp(a, np.array([0.5, 0.5, 0.42], np.float32), 0.5 * lichen)
    rough = 0.7 + 0.1 * C.noise(4, 60)
    return finish(name, C, a, h, rough, nstrength=0.6)

def make_terracotta(name):
    S = SETS[name]; C = Canvas(S['px'], 109)
    wheel = np.sin(2 * math.pi * (C.V * 60 + 0.5 * C.noise(1, 6))) * 0.5 + 0.5
    h = 0.0003 * wheel + 0.0004 * C.noise(2, 30, 1.0)
    a = col((1.0, 0.85, 0.75), h.shape) * (1 + 0.1 * C.noise(2, 40) + 0.03 * wheel)[..., None]
    smoke = sstep(0.5, 2.0, C.noise(1, 8)); a = lerp(a, a * np.array([0.5, 0.48, 0.47], np.float32), 0.6 * smoke)
    chip = sstep(2.2, 2.4, C.noise(4, 60)); h -= 0.002 * chip; a = lerp(a, a * 1.15, chip)
    rough = 0.65 + 0.1 * smoke
    return finish(name, C, a, h, rough)

def ground_common(C, a, h, peb_n=600, peb_r=(1.0, 5.0), peb_col=(0.95, 0.9, 0.84)):
    peb = np.zeros_like(h)
    scatter(C, peb_n, sh_pebble, peb, lambda k: k['r'] + 2, r=lambda R: R.uniform(*peb_r), ang=lambda R: R.uniform(0, 3.14), depth=lambda R: R.uniform(0.002, 0.007), ecc=lambda R: R.uniform(0.5, 0.95))
    pm = sstep(0.0004, 0.0015, peb)
    a = lerp(a, np.array(peb_col, np.float32) * (1 + 0.15 * C.noise(60, 500, 0.3))[..., None], pm * 0.8)
    return a, h + peb, pm

def footprints(C, h, n, L=(26, 34), size_m=5.0, depth=(0.004, 0.01), along=None):
    """n footprints (bare feet, 24-28 cm), in walking pairs; along: walking direction (radians) or None (any)."""
    px = C.N / size_m
    for _ in range(n):
        ang = (along if along is not None else C.R.uniform(0, 2 * math.pi)) + C.R.normal(0, 0.35); x, y = C.R.random(), C.R.random()
        Lp = C.R.uniform(*L) / 100 * px; dp = C.R.uniform(*depth)
        for k in range(C.R.integers(1, 4)):
            side = 1 if k % 2 == 0 else -1; ox = side * 0.06 * px; oy = k * 0.65 * px
            dx, dy = rot(np.array(ox), np.array(oy), -ang)
            C.stamp(h, (x + float(dx) / C.N) % 1, (y - float(dy) / C.N) % 1, Lp * 0.7, sh_foot, 'add', L=Lp, ang=ang, depth=dp, side=side)

def hooves(C, h, n, size_m, depth=(0.006, 0.015), along=None, spread=1.0):
    px = C.N / size_m
    for _ in range(n):
        ang = (along if along is not None else C.R.uniform(0, 2 * math.pi)) + C.R.normal(0, 0.25); x, y = C.R.random(), C.R.random()
        if along is not None: x = 0.5 + C.R.normal(0, 0.06 * spread)
        r = C.R.uniform(0.045, 0.065) * px
        C.stamp(h, x % 1, y, r * 1.2, sh_hoof, 'min', r=r, ang=ang, depth=C.R.uniform(*depth))

def make_road(name):
    S = SETS[name]; C = Canvas(S['px'], 110); sz = S['size_m']; px = C.N / sz
    wander = 0.012 * C.noise(1, 4, 1.2, aniso=(4, 1))                                     # ruts wander a little along the road
    rut = np.zeros_like(C.U)
    for c0 in (0.5 - 0.75 / sz, 0.5 + 0.75 / sz):
        d = np.abs(((C.U - c0 - wander + 0.5) % 1.0) - 0.5) * sz                           # metres from the rut line
        rut = np.maximum(rut, np.exp(-(d / 0.11) ** 2))
    berm = np.zeros_like(rut)
    for c0 in (0.5 - 0.75 / sz, 0.5 + 0.75 / sz):
        d = np.abs(((C.U - c0 - wander + 0.5) % 1.0) - 0.5) * sz; berm = np.maximum(berm, np.exp(-((d - 0.2) / 0.07) ** 2) + np.exp(-((d + 0.2) / 0.07) ** 2))
    h = -0.045 * rut * np.clip(0.85 + 0.2 * C.noise(2, 20, 1.0, aniso=(4, 1)), 0.5, 1.2) + 0.008 * berm + 0.004 * C.noise(1, 20, 1.2) + 0.0012 * C.noise(20, 300, 0.6)
    mid = np.exp(-((((C.U - 0.5 - wander + 0.5) % 1.0) - 0.5) * sz / 0.45) ** 2)
    hooves(C, h, 150, sz, along=0.0, depth=(0.004, 0.011)); hooves(C, h, 30, sz, depth=(0.004, 0.011))
    footprints(C, h, 55, size_m=sz, along=0.0, depth=(0.003, 0.008)); footprints(C, h, 20, size_m=sz, depth=(0.003, 0.008))
    dust = C.noise(1, 10, 1.1)
    a = lerp(col((1.0, 0.92, 0.80), h.shape), col((1.08, 1.02, 0.92), h.shape), 0.5 * mid + 0.3 * sstep(-1, 1, dust))
    a *= (1 + 0.06 * C.noise(4, 80) + 0.05 * C.noise(80, 500, 0.3))[..., None]
    a, h, pm = ground_common(C, a, h, 700, (1.0, 4.0))
    damp = np.clip(sstep(0.3, 1.3, C.noise(1, 8, 1.2) + 0.8 * rut) * (0.4 + 0.6 * rut), 0, 1)
    a = lerp(a, a * np.array([0.55, 0.52, 0.5], np.float32), 0.75 * damp)
    straw = np.zeros_like(h); scatter(C, 500, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 1.0, ang, taper=False), straw, lambda k: k['L'] * 0.6 + 2, L=lambda R: R.uniform(8, 30), ang=lambda R: R.uniform(0, 3.14))
    a = lerp(a, np.array([1.3, 1.15, 0.75], np.float32), 0.6 * np.clip(straw, 0, 1))
    dung = np.zeros_like(h); scatter(C, 3, sh_pebble, dung, lambda k: k['r'] + 4, op='max', r=lambda R: R.uniform(0.05, 0.09) * px, ang=lambda R: R.uniform(0, 3.14), depth=1.0, ecc=lambda R: R.uniform(0.6, 0.9))
    dung = np.clip(dung * 3, 0, 1) * sstep(-1.5, 0.5, C.noise(20, 200)); a = lerp(a, np.array([0.38, 0.33, 0.25], np.float32), 0.8 * dung); h += 0.01 * dung * (0.5 + 0.5 * C.noise(40, 300))
    rough = 0.93 - 0.45 * damp * rut - 0.15 * damp - 0.15 * dung
    return finish(name, C, a, h, rough, nstrength=1.0)

def make_ground_town(name):
    S = SETS[name]; C = Canvas(S['px'], 111); sz = S['size_m']; px = C.N / sz
    h = 0.006 * C.noise(1, 15, 1.2) + 0.0015 * C.noise(15, 300, 0.7)
    footprints(C, h, 80, size_m=sz, depth=(0.002, 0.006)); hooves(C, h, 25, sz, depth=(0.003, 0.009))   # few and shallow: many read as a pattern
    trodden = C.noise(1, 6, 1.2)
    a = lerp(col((1.08, 0.95, 0.78), h.shape), col((0.80, 0.74, 0.68), h.shape), sstep(-1.2, 1.2, trodden + 0.5 * C.noise(2, 12)))
    a *= (1 + 0.07 * C.noise(3, 60) + 0.05 * C.noise(80, 500, 0.3))[..., None]
    a, h, pm = ground_common(C, a, h, 900, (0.8, 4.0))
    sherd = np.zeros_like(h)
    scatter(C, 70, lambda lx, ly, r, ang: (np.maximum(np.abs(rot(lx, ly, ang)[0]) / r, np.abs(rot(lx, ly, ang)[1]) / (0.7 * r) + 0.3 * np.abs(rot(lx, ly, ang + 1)[0]) / r) < 1).astype(np.float32),
            sherd, lambda k: k['r'] * 1.6, op='max', r=lambda R: R.uniform(3, 9), ang=lambda R: R.uniform(0, 3.14))
    a = lerp(a, np.array([1.35, 0.7, 0.42], np.float32), 0.8 * sherd); h += 0.002 * sherd
    straw = np.zeros_like(h); scatter(C, 900, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 1.0, ang, taper=False), straw, lambda k: k['L'] * 0.6 + 2, L=lambda R: R.uniform(6, 22), ang=lambda R: R.uniform(0, 3.14))
    straw *= sstep(-0.5, 1.0, C.noise(1, 8)); a = lerp(a, np.array([1.35, 1.2, 0.8], np.float32), 0.6 * np.clip(straw, 0, 1)); h += 0.0006 * np.clip(straw, 0, 1)
    dung = np.zeros_like(h); scatter(C, 3, sh_pebble, dung, lambda k: k['r'] + 4, op='max', r=lambda R: R.uniform(0.05, 0.1) * px, ang=lambda R: R.uniform(0, 3.14), depth=1.0, ecc=lambda R: R.uniform(0.6, 0.9))
    dung = np.clip(dung * 3, 0, 1) * sstep(-1.5, 0.5, C.noise(20, 200)); a = lerp(a, np.array([0.4, 0.34, 0.26], np.float32), 0.8 * dung); h += 0.01 * dung
    damp = sstep(0.9, 1.8, C.noise(1, 10, 1.2)); a = lerp(a, a * np.array([0.6, 0.57, 0.55], np.float32), 0.7 * damp)
    rough = 0.92 - 0.25 * damp - 0.1 * dung
    return finish(name, C, a, h, rough)

def make_ground_earth(name):
    S = SETS[name]; C = Canvas(S['px'], 112); sz = S['size_m']
    h = 0.008 * C.noise(1, 15, 1.2) + 0.002 * C.noise(15, 300, 0.7)
    F1, F2, ID = C.worley(26); e = F2 - F1 + 0.05 * C.noise(10, 120)
    cm = sstep(-0.2, 1.0, C.noise(1, 6, 1.1)); crack = (1 - sstep(0.0, 0.07, e)) * cm
    plate = per_id(C, ID, -1, 1)
    h -= 0.004 * crack; h += 0.0015 * plate * cm
    a = lerp(col((1.0, 0.90, 0.74), h.shape), col((0.86, 0.78, 0.66), h.shape), sstep(-1, 1, C.noise(1, 8, 1.1)))
    a *= (1 + 0.06 * C.noise(3, 60) + 0.04 * plate * cm + 0.05 * C.noise(80, 500, 0.3))[..., None]; a *= (1 - 0.5 * crack)[..., None]
    a, h, pm = ground_common(C, a, h, 700, (0.8, 4.5))
    tufts = sstep(0.4, 1.4, C.noise(2, 20, 1.1)); g = np.zeros_like(h)
    for _ in range(420):
        x, y = C.R.random(), C.R.random()
        if C.R.random() > float(tufts[int(y * C.N), int(x * C.N)]) + 0.1: continue
        for k in range(C.R.integers(6, 16)):
            L = C.R.uniform(8, 26); C.stamp(g, x, y, L * 0.8, lambda lx, ly, L, ang: sh_stroke(lx - math.sin(ang) * L * 0.45, ly + math.cos(ang) * L * 0.45, L, 1.4, ang), 'max', L=L, ang=C.R.uniform(0, 2 * math.pi))
    g = np.clip(g, 0, 1); dry = sstep(-1, 1, C.noise(2, 30))
    gc = lerp(np.array([1.6, 1.4, 0.8], np.float32) * np.ones_like(a), np.array([0.8, 0.9, 0.45], np.float32) * np.ones_like(a), 0.35 * (1 - dry))
    a = lerp(a, gc, 0.85 * g); h += 0.004 * g
    twig = np.zeros_like(h); scatter(C, 60, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 2.0, ang, taper=False), twig, lambda k: k['L'] * 0.6 + 2, op='max', L=lambda R: R.uniform(15, 50), ang=lambda R: R.uniform(0, 3.14))
    a = lerp(a, np.array([0.45, 0.35, 0.25], np.float32), 0.8 * twig); h += 0.003 * twig
    rough = 0.94 - 0.05 * g
    return finish(name, C, a, h, rough)

def make_ground_grass(name):
    S = SETS[name]; C = Canvas(S['px'], 113); sz = S['size_m']
    cover_n = C.noise(1.5, 14, 1.2) + 0.5 * C.noise(14, 80, 0.8)
    cover = sstep(-0.6, 0.6, cover_n)
    g = np.zeros((C.N, C.N), np.float32); hue = np.zeros_like(g); hh = np.zeros_like(g)
    for _ in range(60000):
        x, y = C.R.random(), C.R.random()
        if C.R.random() > float(cover[int(y * C.N), int(x * C.N)]) * 1.15: continue
        L = C.R.uniform(6, 20); ang = C.R.uniform(0, 2 * math.pi); v = C.R.random()
        C.stamp(g, x, y, L * 0.6, sh_stroke, 'max', L=L, w=1.3, ang=ang)
        C.stamp(hue, x, y, L * 0.6, lambda lx, ly, L, ang, v: v * sh_stroke(lx, ly, L, 1.3, ang), 'max', L=L, ang=ang, v=v)
        C.stamp(hh, x, y, L * 0.6, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 1.3, ang) * np.clip(0.5 - rot(lx, ly, ang)[1] / L, 0, 1), 'max', L=L, ang=ang)
    g = np.clip(g, 0, 1)
    dry = sstep(-0.8, 1.2, C.noise(1, 10, 1.1)) * 0.6 + 0.4 * hue
    a = lerp(col((0.55, 0.75, 0.25), g.shape), col((1.25, 1.15, 0.55), g.shape), dry)
    a *= (0.75 + 0.5 * hue)[..., None] * (1 + 0.1 * C.noise(4, 60))[..., None]
    alpha = np.clip(C.blur(g, 0.8) * 2.2, 0, 1) * sstep(0.0, 0.2, cover)
    a = lerp(a * 0.55, a, g)                                                                # gaps between blades in shade
    h = 0.006 * hh + 0.002 * C.noise(4, 60)
    rough = 0.85 + 0.0 * h
    return finish(name, C, a, h, rough, alpha=alpha, nstrength=0.7, ao_mul=0.6)

def make_ground_mud(name):
    S = SETS[name]; C = Canvas(S['px'], 114); sz = S['size_m']
    h = 0.012 * C.noise(1, 12, 1.2) + 0.002 * C.noise(12, 300, 0.7)
    footprints(C, h, 110, size_m=sz, depth=(0.01, 0.025)); hooves(C, h, 70, sz, depth=(0.015, 0.035))
    hb = C.blur(h, 2); water_level = np.quantile(hb, 0.18); puddle = sstep(water_level + 0.002, water_level - 0.002, hb)
    drier = sstep(0.4, 1.4, C.noise(1, 8, 1.1)) * (1 - puddle)
    F1, F2, _ = C.worley(30); crack = (1 - sstep(0.0, 0.06, F2 - F1 + 0.04 * C.noise(20, 200))) * sstep(0.6, 1.0, drier)
    h -= 0.003 * crack
    a = lerp(col((0.85, 0.80, 0.74), h.shape), col((1.35, 1.22, 1.05), h.shape), drier)
    a *= (1 + 0.08 * C.noise(3, 60))[..., None] * (1 - 0.5 * crack)[..., None]
    a = lerp(a, np.array([0.55, 0.55, 0.55], np.float32) * np.ones_like(a), 0.7 * puddle)
    h = np.where(puddle > 0.5, np.maximum(h, water_level), h)
    a, h, pm = ground_common(C, a, h, 150, (0.8, 3.0), peb_col=(1.4, 1.3, 1.2))
    rough = 0.45 + 0.4 * drier - 0.4 * puddle + 0.05 * C.noise(10, 200)
    return finish(name, C, a, h, np.clip(rough, 0.04, 1), nstrength=1.0)

def make_ground_silt(name):
    S = SETS[name]; C = Canvas(S['px'], 115); sz = S['size_m']
    phase = C.U * 22 + 1.6 * C.noise(1, 5, 1.2) + 0.3 * C.noise(5, 30)
    rip = (np.mod(phase, 1.0)); rip = np.where(rip < 0.7, rip / 0.7, (1 - rip) / 0.3)        # asymmetric wind / water ripples
    rm = sstep(-0.8, 0.8, C.noise(1, 6, 1.1))
    h = 0.006 * rip * rm + 0.004 * C.noise(1, 15, 1.2) + 0.0006 * C.noise(30, 400, 0.4)
    a = lerp(col((1.0, 0.95, 0.85), h.shape), col((0.88, 0.84, 0.78), h.shape), sstep(-1, 1, C.noise(1, 8)))
    a *= (1 + 0.05 * (rip - 0.5) * rm + 0.06 * C.noise(60, 500, 0.3))[..., None]
    a, h, pm = ground_common(C, a, h, 400, (0.6, 3.0), peb_col=(0.7, 0.66, 0.6))
    damp = sstep(0.8, 1.8, C.noise(1, 8, 1.2)); a = lerp(a, a * 0.7, 0.6 * damp)
    rough = 0.92 - 0.3 * damp
    return finish(name, C, a, h, rough)

def make_ground_forest(name):
    S = SETS[name]; C = Canvas(S['px'], 116); sz = S['size_m']
    h = 0.01 * C.noise(1, 12, 1.2) + 0.002 * C.noise(12, 200, 0.7)
    a = col((0.75, 0.65, 0.55), h.shape) * (1 + 0.1 * C.noise(2, 40))[..., None]
    lh = np.zeros_like(h)
    palette = np.array([(1.3, 0.9, 0.5), (1.0, 0.65, 0.35), (0.7, 0.5, 0.3), (1.25, 1.05, 0.55), (0.55, 0.45, 0.32), (0.9, 0.95, 0.55)], np.float32)
    for k in range(9000):
        x, y = C.R.random(), C.R.random(); L = C.R.uniform(10, 30); ang = C.R.uniform(0, 6.28); cc = palette[C.R.integers(len(palette))] * C.R.uniform(0.75, 1.15)
        z = 0.0002 * k / 9000 * 30
        def leaf(lx, ly, L, ang):
            m = sh_leaf(lx, ly, L, ang); return m
        N = C.N; cx, cy = x * N, y * N; r = int(L * 0.6) + 1
        cols = np.arange(int(cx) - r, int(cx) + r + 1); rows = np.arange(int(cy) - r, int(cy) + r + 1)
        lx = (cols + 0.5 - cx)[None, :].repeat(len(rows), 0); ly = (rows + 0.5 - cy)[:, None].repeat(len(cols), 1)
        m = sh_leaf(lx, ly, L, ang); ix = np.ix_(rows % N, cols % N)
        vein = np.exp(-(rot(lx, ly, ang)[0] / 0.8) ** 2) * m
        a[ix] = a[ix] * (1 - m[..., None]) + (cc * (1 - 0.25 * vein[..., None])) * m[..., None]
        lh[ix] = np.where(m > 0.3, z + 0.0015 * m, lh[ix])
    h += lh
    twig = np.zeros_like(h); scatter(C, 120, lambda lx, ly, L, ang: sh_stroke(lx, ly, L, 2.5, ang, taper=False), twig, lambda k: k['L'] * 0.6 + 2, op='max', L=lambda R: R.uniform(20, 80), ang=lambda R: R.uniform(0, 3.14))
    a = lerp(a, np.array([0.4, 0.3, 0.2], np.float32), 0.85 * twig); h += 0.004 * twig
    rough = 0.8 + 0.1 * C.noise(4, 60)
    return finish(name, C, a, h, rough, nstrength=0.8)

def make_crop_field(name):
    S = SETS[name]; C = Canvas(S['px'], 117); sz = S['size_m']; rows = 10
    phase = C.U * rows + 0.05 * C.noise(1, 6, 1.2); f = np.mod(phase, 1.0); ridge = 0.5 - 0.5 * np.cos(2 * math.pi * f)
    h = 0.06 * ridge + 0.006 * C.noise(2, 40, 1.0) + 0.002 * C.noise(40, 400, 0.5)
    soil = lerp(col((0.95, 0.80, 0.62), h.shape), col((0.75, 0.62, 0.48), h.shape), 1 - ridge) * (1 + 0.08 * C.noise(3, 80))[..., None]
    plants = np.zeros_like(h)
    for k in range(9000):
        r_ = C.R.integers(rows); u = (r_ + 0.5 + C.R.normal(0, 0.04)) / rows; v = C.R.random()
        L = C.R.uniform(6, 18); C.stamp(plants, u, v, L * 0.7, lambda lx, ly, L, ang: sh_stroke(lx - math.sin(ang) * L * 0.4, ly + math.cos(ang) * L * 0.4, L, 1.8, ang), 'max', L=L, ang=C.R.uniform(0, 6.28))
    gaps = sstep(-1.2, 0.0, C.noise(1, 12, 1.1)); plants = np.clip(plants, 0, 1) * gaps
    a = lerp(soil, np.array([0.55, 0.85, 0.25], np.float32) * (1 + 0.15 * C.noise(10, 200))[..., None], 0.85 * plants)
    h += 0.008 * plants
    rough = 0.93 - 0.08 * plants
    return finish(name, C, a, h, rough, nstrength=0.8)

MAKERS = {k: globals()['make_' + k] for k in SETS}

# ================================================================ files
def write_set(name, d):
    from PIL import Image
    base, nm, orm = MAKERS[name](name); F = files(name)
    if base.shape[2] == 4: Image.fromarray(base, 'RGBA').save(os.path.join(d, F['basecolor']), optimize=True)
    else: Image.fromarray(base, 'RGB').save(os.path.join(d, F['basecolor']), quality=90, optimize=True)
    Image.fromarray(nm, 'RGB').save(os.path.join(d, F['normal']), quality=92, optimize=True)
    Image.fromarray(orm, 'RGB').save(os.path.join(d, F['orm']), quality=90, optimize=True)

def ensure(d=None, only=None, force=False):
    """Writes every set (or the sets in only) into d unless it is there for this VERSION; returns d."""
    d = d or OUT_DIR; os.makedirs(d, exist_ok=True); stamp = os.path.join(d, 'VERSION.txt')
    fresh = (not force) and os.path.exists(stamp) and open(stamp).read().strip() == VERSION
    for name in (only or SETS):
        if fresh and all(os.path.exists(os.path.join(d, f)) for f in files(name).values()): continue
        write_set(name, d)
    if not only: open(stamp, 'w').write(VERSION + '\n')
    return d

def swatch(d, out, names=None, px=256):
    """Contact sheet: per set its base colour, a simple lit render (sun from the upper left) and roughness."""
    from PIL import Image, ImageDraw
    names = names or list(SETS); sheet = Image.new('RGB', (px * 3, px * len(names)), (40, 40, 40)); dr = ImageDraw.Draw(sheet)
    for i, n in enumerate(names):
        F = files(n); b = Image.open(os.path.join(d, F['basecolor'])).convert('RGB').resize((px, px), Image.LANCZOS)
        nm = np.asarray(Image.open(os.path.join(d, F['normal'])).resize((px, px), Image.LANCZOS), np.float32) / 127.5 - 1
        L = np.array([-0.5, 0.5, 0.7]); L /= np.linalg.norm(L); sh = np.clip((nm * L).sum(-1), 0, 1)
        lit = Image.fromarray((np.asarray(b, np.float32) * (0.25 + 0.95 * sh[..., None])).clip(0, 255).astype(np.uint8))
        o = Image.open(os.path.join(d, F['orm'])).resize((px, px), Image.LANCZOS).split()[1].convert('RGB')
        for k, im in enumerate((b, lit, o)): sheet.paste(im, (k * px, i * px))
        dr.text((4, i * px + 4), n, fill=(255, 255, 0))
    sheet.save(out, quality=88)

if __name__ == '__main__':
    import time
    d = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('-') else OUT_DIR
    only = [a for a in sys.argv[2:] if a in SETS] or None
    t = time.time(); ensure(d, only, force=bool(only) or os.environ.get('FORCE') == '1')
    print('PBR sets in %s (%.0f s): %s' % (d, time.time() - t, ', '.join(only or SETS)))
    if os.environ.get('SWATCH'): swatch(d, os.environ['SWATCH'], only)
