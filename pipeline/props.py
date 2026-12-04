"""Street-life props for the towns and villages (pots, baskets, cots, carts, well, hearth, stalls ...), made here from
nothing: no downloads, no photo textures.  Run with Blender as a Python module:

    /home/user/bl/venv/bin/python pipeline/props.py            all props
    /home/user/bl/venv/bin/python pipeline/props.py well cart_solid      only these

What it makes (pipeline/out/props/):
  <id>.glb          one prop: an empty '<id>' (the root, at the ground under the prop's middle) with two meshes
                    '<id>_LOD0' (full) and '<id>_LOD1' (about a third of the triangles; Unity's LODGroup naming) that
                    share one material with three small baked textures: base colour (with the baked contact shadow),
                    normal map (tangent space) and metallic-roughness (glTF: G roughness, B metal); and socket empties
                    where the game adds effects or other things: 'fx_smoke' (hearth), 'fx_flame' (lamps), 'socket_tree'
                    (tree platform), 'socket_yoke' (where the bullocks stand at a cart).
  catalogue.json    every prop: id, kind, file, size and footprint (m), LOD triangle counts, texture size, the zones of
                    game/world/life.json it belongs to, whether it blocks walking, sockets.
  <id>.jpg          nothing else; the picture sheet is made by pipeline/life_plan.py's render (see its doc).

Axes: Blender z up, the FRONT of a prop (the open side of a stall, the pole of a cart, the mouth of a hearth) towards
local -Y, as every builder of city.py does, so tile_build's rotation rule (rot 0 faces south) holds for props too.  In the
.glb (y up) the front is towards +Z.  Sizes are real metres.

How a prop is made: a Kit collects simple parts (lathe profiles for pots and baskets, tubes for poles, ropes and spokes,
boxes for planks, lumpy ellipsoids for heaps, sheets for cloth and mats), each with its own procedural material and a
'proc' coordinate in metres along the part (so wood grain runs along a pole, rope twists along a rope, a basket weave
follows the basket).  The parts become one mesh, which gets a UV atlas (smart project); the procedural materials are
baked into it (colour, normal from the procedural bump, roughness, metal, ambient occlusion against a ground plane),
and the mesh gets one plain glTF material with those textures.  LOD1 is the same mesh decimated.

SPEC below is plain data (no Blender needed): tests/test_life.py checks game/world/life.json against it."""
import json, math, os, random, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
OUT = os.environ.get('PROPS_OUT') or os.path.join(ROOT, 'out', 'props')
try:
    import bpy, mathutils
except ImportError:                       # the data part (SPEC) is used without Blender
    bpy = mathutils = None

# ================================================================ the props (plain data)
# kind: what sort of thing; zones: where it belongs (game/world/life.json zone ids); blocks: the walker cannot pass
# through it (a collider in the game); tex: baked texture size in pixels; lod1: share of LOD0 triangles kept in LOD1.
SPEC = {
    'water_pot':        dict(kind='pottery',   zones=['house_front', 'courtyard', 'well_square', 'river_bank', 'village', 'market_street', 'gate', 'school_of_arms'], blocks=False, tex=256, lod1=0.4, note='matka on a straw ring'),
    'pot_stack':        dict(kind='pottery',   zones=['house_front', 'courtyard', 'well_square', 'market_street', 'village'], blocks=False, tex=256, lod1=0.4, note='three water pots stacked, a lid cup on top'),
    'storage_jar':      dict(kind='pottery',   zones=['courtyard', 'house_front', 'village'], blocks=True, tex=256, lod1=0.4, note='big grain jar with painted bands (Painted Grey Ware look) and a lid'),
    'pot_group':        dict(kind='pottery',   zones=['house_front', 'courtyard', 'village', 'river_bank', 'market_street'], blocks=False, tex=512, lod1=0.35, note='six pots, bowls and a lota together'),
    'grain_basket':     dict(kind='household', zones=['house_front', 'courtyard', 'market_street', 'village', 'field_edge', 'river_bank'], blocks=False, tex=256, lod1=0.4, note='woven basket heaped with barley'),
    'basket_stack':     dict(kind='household', zones=['courtyard', 'house_front', 'market_street', 'village'], blocks=False, tex=256, lod1=0.4, note='baskets stacked upside down'),
    'winnowing_tray':   dict(kind='household', zones=['courtyard', 'house_front', 'village', 'field_edge', 'market_street'], blocks=False, tex=256, lod1=0.45, note='supa: woven tray with some grain'),
    'charpai':          dict(kind='household', zones=['house_front', 'courtyard', 'village', 'well_square', 'market_street', 'gate', 'school_of_arms'], blocks=True, tex=512, lod1=0.35, note='rope bed on turned legs, folded quilt'),
    'stool':            dict(kind='household', zones=['house_front', 'courtyard', 'market_street', 'village'], blocks=False, tex=256, lod1=0.45, note='low pidha stool with a woven seat'),
    'mortar_pestle':    dict(kind='household', zones=['courtyard', 'house_front', 'village'], blocks=False, tex=256, lod1=0.4, note='okhli wooden mortar and long pestle'),
    'grindstone':       dict(kind='household', zones=['courtyard', 'house_front', 'village'], blocks=False, tex=256, lod1=0.45, note='quern: two stones and a peg'),
    'hearth':           dict(kind='household', zones=['courtyard', 'house_front', 'village', 'gate', 'school_of_arms'], blocks=True, tex=512, lod1=0.35, note='clay chulha with a sooty pot, ash and sticks; fx_smoke socket', sockets=['fx_smoke']),
    'firewood_stack':   dict(kind='household', zones=['courtyard', 'house_front', 'village', 'field_edge'], blocks=True, tex=256, lod1=0.35, note='stacked logs'),
    'cloth_line':       dict(kind='household', zones=['courtyard', 'river_bank', 'village', 'house_front'], blocks=False, tex=512, lod1=0.4, note='two forked posts, rope and drying cloths'),
    'dung_cakes_drying':dict(kind='farm',      zones=['house_front', 'courtyard', 'village', 'field_edge'], blocks=False, tex=256, lod1=0.45, note='dung cakes drying on the ground'),
    'dung_cake_stack':  dict(kind='farm',      zones=['field_edge', 'village', 'courtyard'], blocks=True, tex=256, lod1=0.35, note='bitaura: dome of stored dung cakes, mud-capped'),
    'dung_wall':        dict(kind='farm',      zones=['courtyard', 'village', 'field_edge'], blocks=True, tex=512, lod1=0.4, note='low mud wall with dung cakes slapped on to dry'),
    'straw_heap':       dict(kind='farm',      zones=['field_edge', 'village', 'courtyard', 'gate'], blocks=True, tex=512, lod1=0.35, note='conical straw stack round a pole'),
    'grain_drying_mat': dict(kind='farm',      zones=['courtyard', 'village', 'field_edge', 'house_front', 'market_street'], blocks=False, tex=512, lod1=0.45, note='reed mat with grain spread to dry and a wooden rake'),
    'sacks':            dict(kind='farm',      zones=['market_street', 'gate', 'courtyard', 'house_front', 'field_edge', 'village'], blocks=True, tex=256, lod1=0.4, note='tied grain sacks in a pile'),
    'fodder_trough':    dict(kind='animal',    zones=['courtyard', 'village', 'gate', 'field_edge', 'house_front'], blocks=True, tex=256, lod1=0.4, note='mud manger with chaff'),
    'water_trough':     dict(kind='animal',    zones=['well_square', 'gate', 'school_of_arms', 'village'], blocks=True, tex=256, lod1=0.45, note='stone trough with water'),
    'tether_post':      dict(kind='animal',    zones=['house_front', 'courtyard', 'village', 'field_edge'], blocks=True, tex=256, lod1=0.45, note='khunta: peg post with a rope'),
    'hitching_rail':    dict(kind='animal',    zones=['gate', 'school_of_arms', 'market_street'], blocks=True, tex=256, lod1=0.45, note='two posts and a rail for horses'),
    'chicken_coop':     dict(kind='animal',    zones=['courtyard', 'village', 'house_front'], blocks=False, tex=256, lod1=0.4, note='upturned woven basket, a stone on top'),
    'fence_wattle':     dict(kind='fence',     zones=['village', 'field_edge', 'courtyard'], blocks=True, tex=256, lod1=0.5, note='3 m of woven wattle between stakes'),
    'fence_rail':       dict(kind='fence',     zones=['field_edge', 'gate', 'school_of_arms', 'village'], blocks=True, tex=256, lod1=0.5, note='3 m of post and rail'),
    'well':             dict(kind='water',     zones=['well_square', 'village'], blocks=True, tex=1024, lod1=0.35, note='brick ring well, timber frame, pulley, rope and bucket'),
    'shrine':           dict(kind='sacred',    zones=['well_square', 'village', 'gate', 'market_street'], blocks=True, tex=512, lod1=0.4, note='brick plinth, mud niche, red-smeared stone, lamp and flowers', sockets=['fx_flame']),
    'tree_platform':    dict(kind='sacred',    zones=['well_square', 'village', 'market_street', 'gate'], blocks=True, tex=512, lod1=0.4, note='round chabutra round a tree (the tree comes from the tree library: socket_tree)', sockets=['socket_tree', 'fx_flame']),
    'cart_solid':       dict(kind='vehicle',   zones=['house_front', 'market_street', 'gate', 'field_edge', 'village'], blocks=True, tex=1024, lod1=0.35, note='bullock cart with solid plank wheels, loaded with sacks', sockets=['socket_yoke']),
    'cart_spoked':      dict(kind='vehicle',   zones=['market_street', 'gate', 'field_edge', 'courtyard'], blocks=True, tex=1024, lod1=0.35, note='bullock cart with spoked wheels and a mat hood', sockets=['socket_yoke']),
    'yoke':             dict(kind='vehicle',   zones=['house_front', 'courtyard', 'field_edge', 'village'], blocks=False, tex=256, lod1=0.45, note='loose yoke beam with pegs and ropes'),
    'stall_pottery':    dict(kind='market',    zones=['market_street'], blocks=True, tex=1024, lod1=0.35, note='awning stall with pots and bowls'),
    'stall_cloth':      dict(kind='market',    zones=['market_street'], blocks=True, tex=1024, lod1=0.35, note='awning stall with cloth stacks and bolts'),
    'stall_vegetables': dict(kind='market',    zones=['market_street'], blocks=True, tex=1024, lod1=0.35, note='awning stall with baskets of greens, gourds, brinjal and pulses'),
    'stall_metalware':  dict(kind='market',    zones=['market_street'], blocks=True, tex=1024, lod1=0.35, note='awning stall with copper and bronze pots, plates and lotas'),
    'archery_target':   dict(kind='school',    zones=['school_of_arms'], blocks=True, tex=512, lod1=0.4, note='straw butt with a painted face on a tripod'),
    'weapon_rack':      dict(kind='school',    zones=['school_of_arms', 'gate'], blocks=True, tex=512, lod1=0.4, note='rack of staves, spears and bows, a hide shield'),
}

# ================================================================ geometry kit (Blender maths only through mathutils)
def T(pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    """4x4 transform: scale, then rotate (Euler XYZ, radians), then move."""
    S = mathutils.Matrix.Diagonal((*(scale if isinstance(scale, (tuple, list)) else (scale,) * 3), 1.0))
    return mathutils.Matrix.Translation(pos) @ mathutils.Euler(rot, 'XYZ').to_matrix().to_4x4() @ S

class Noise:
    """Smooth 3D wobble: a sum of a few random-direction sine waves (deterministic from the seed)."""
    def __init__(s, seed, n=5, freq=4.0):
        R = random.Random(seed); s.w = []
        for k in range(n):
            d = [R.gauss(0, 1) for _ in range(3)]; L = math.sqrt(sum(x * x for x in d)) or 1; f = freq * (1.6 ** k) * R.uniform(0.7, 1.3)
            s.w.append(([x / L * f for x in d], R.uniform(0, 6.283), 0.55 ** k))
        s.norm = sum(a for _, _, a in s.w)
    def __call__(s, x, y, z):
        return sum(a * math.sin(d[0] * x + d[1] * y + d[2] * z + p) for d, p, a in s.w) / s.norm

class Kit:
    def __init__(s, seed=1):
        s.V = []; s.F = []; s.R = random.Random(seed); s.sockets = {}
    def add(s, verts, faces, uvs, mat, smooth=False, M=None):
        b = len(s.V)
        if M is not None: verts = [tuple(M @ mathutils.Vector(v)) for v in verts]
        s.V.extend(tuple(v) for v in verts); pr = s.R.random()
        for f, uv in zip(faces, uvs):
            if len(set(f)) < 3: continue
            s.F.append((tuple(i + b for i in f), mat, smooth, uv, pr))
        return b
    def socket(s, name, pos): s.sockets[name] = tuple(pos)

    def lathe(s, prof, mat, n=16, M=None, smooth=True, cap0=True, cap1=False, wob=0.0, seed=None, phase=0.0):
        """Surface of revolution of prof [(r, z), ...] (bottom to top) about z."""
        nz = Noise(s.R.random() if seed is None else seed, 4, 3.0) if wob else None
        rr = max(r for r, _ in prof) or 1.0; V = []; rings = []; vs = [0.0]
        for i in range(1, len(prof)): vs.append(vs[-1] + math.dist(prof[i - 1], prof[i]))
        for i, (r, z) in enumerate(prof):
            if r < 1e-6: rings.append([len(V)]); V.append((0, 0, z)); continue
            ring = []
            for j in range(n):
                a = 2 * math.pi * j / n + phase; k = 1.0 + (wob * nz(math.cos(a), math.sin(a), z * 3) if nz else 0.0)
                ring.append(len(V)); V.append((r * k * math.cos(a), r * k * math.sin(a), z))
            rings.append(ring)
        F, UV = [], []
        for i in range(len(rings) - 1):
            A, B = rings[i], rings[i + 1]
            for j in range(n):
                u0, u1 = rr * 2 * math.pi * j / n, rr * 2 * math.pi * (j + 1) / n
                if len(A) == 1: F.append((A[0], B[(j + 1) % n], B[j])); UV.append(((u0, vs[i]), (u1, vs[i + 1]), (u0, vs[i + 1])))
                elif len(B) == 1: F.append((A[j], A[(j + 1) % n], B[0])); UV.append(((u0, vs[i]), (u1, vs[i]), (u0, vs[i + 1])))
                else: F.append((A[j], A[(j + 1) % n], B[(j + 1) % n], B[j])); UV.append(((u0, vs[i]), (u1, vs[i]), (u1, vs[i + 1]), (u0, vs[i + 1])))
        for cap, ring, flip in ((cap0, rings[0], True), (cap1, rings[-1], False)):
            if cap and len(ring) > 2:
                f = tuple(reversed(ring)) if flip else tuple(ring); F.append(f); UV.append(tuple((V[k][0], V[k][1]) for k in f))
        return s.add(V, F, UV, mat, smooth, M)

    def box(s, size, mat, M=None, taper=0.0, smooth=False):
        """Box centred on the origin, size (x, y, z); taper shrinks the top."""
        x, y, z = size[0] / 2, size[1] / 2, size[2] / 2; t = 1.0 - taper
        V = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z), (-x * t, -y * t, z), (x * t, -y * t, z), (x * t, y * t, z), (-x * t, y * t, z)]
        F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        ax = [(0, 1), (0, 1), (0, 2), (1, 2), (0, 2), (1, 2)]
        UV = []
        for f, (a, b) in zip(F, ax):
            if size[a] < size[b]: a, b = b, a                                      # u across, v along the long side
            UV.append(tuple((V[k][b], V[k][a]) for k in f))
        return s.add(V, F, UV, mat, smooth, M)

    def tube(s, pts, r, mat, n=8, M=None, cap=True, closed=False, smooth=True, flat=1.0):
        """Tube along the polyline pts (radius r or a list of radii); flat < 1 squashes the section (planks, straps)."""
        P = [mathutils.Vector(p) for p in pts]; m = len(P); rs = r if isinstance(r, (list, tuple)) else [r] * m
        Tn = []
        for i in range(m):
            if closed: d = P[(i + 1) % m] - P[i - 1]
            else: d = P[min(i + 1, m - 1)] - P[max(i - 1, 0)]
            Tn.append(d.normalized())
        up = mathutils.Vector((0, 0, 1)) if abs(Tn[0].z) < 0.9 else mathutils.Vector((1, 0, 0))
        N0 = (up - Tn[0] * up.dot(Tn[0])).normalized(); Ns = [N0]
        for i in range(1, m):                                                      # parallel transport
            q = Tn[i - 1].rotation_difference(Tn[i]); Ns.append((q @ Ns[-1]).normalized())
        V, F, UV = [], [], []; vs = [0.0]
        for i in range(1, m): vs.append(vs[-1] + (P[i] - P[i - 1]).length)
        rm = max(rs)
        for i in range(m):
            B = Tn[i].cross(Ns[i])
            for j in range(n):
                a = 2 * math.pi * j / n; V.append(tuple(P[i] + (Ns[i] * math.cos(a) * flat + B * math.sin(a)) * rs[i]))
        seg = m if closed else m - 1
        for i in range(seg):
            i2 = (i + 1) % m
            for j in range(n):
                F.append((i * n + j, i * n + (j + 1) % n, i2 * n + (j + 1) % n, i2 * n + j))
                v1 = vs[i] + (P[i2] - P[i]).length if closed and i2 == 0 else vs[i2]
                UV.append(((rm * 6.283 * j / n, vs[i]), (rm * 6.283 * (j + 1) / n, vs[i]), (rm * 6.283 * (j + 1) / n, v1), (rm * 6.283 * j / n, v1)))
        if cap and not closed:
            F.append(tuple(range(n - 1, -1, -1))); UV.append(tuple((V[k][0], V[k][1]) for k in range(n - 1, -1, -1)))
            F.append(tuple((m - 1) * n + j for j in range(n))); UV.append(tuple((V[(m - 1) * n + j][0], V[(m - 1) * n + j][1]) for j in range(n)))
        return s.add(V, F, UV, mat, smooth, M)

    def pole(s, p0, p1, r, mat, n=7, r1=None, wob=0.0, segs=None):
        """A straight round piece of wood from p0 to p1 (slightly crooked if wob)."""
        p0, p1 = mathutils.Vector(p0), mathutils.Vector(p1); L = (p1 - p0).length; k = segs or max(2, int(L / 0.35) + 1)
        d = (p1 - p0).normalized(); side = d.orthogonal().normalized(); side2 = d.cross(side); ph = s.R.uniform(0, 6.28); ph2 = s.R.uniform(0, 6.28)
        pts = [p0 + (p1 - p0) * (i / k) + (side * math.sin(ph + i * 1.7) + side2 * math.sin(ph2 + i * 1.3)) * wob * (math.sin(math.pi * i / k)) for i in range(k + 1)]
        rs = [r + ((r1 if r1 is not None else r) - r) * i / k for i in range(k + 1)]
        return s.tube(pts, rs, mat, n=n)

    def ellip(s, r, mat, M=None, nu=12, nv=8, noise=0.0, half=False, freq=3.0, smooth=True, flatbot=False):
        """Ellipsoid of radii r (x, y, z) (half: the top half only, sitting on z = 0), lumpy by noise."""
        nz = Noise(s.R.random(), 5, freq); V, F, UV = [], [], []; rr = max(r)
        v0 = 0.0 if half else -math.pi / 2; rows = nv
        for i in range(rows + 1):
            lat = v0 + (math.pi / 2 - v0) * i / rows
            for j in range(nu):
                lon = 2 * math.pi * j / nu; x, y, z = math.cos(lat) * math.cos(lon), math.cos(lat) * math.sin(lon), math.sin(lat)
                k = 1.0 + noise * nz(x, y, z); zz = r[2] * z * k
                if flatbot and zz < 0: zz *= 0.25
                V.append((r[0] * x * k, r[1] * y * k, zz))
        for i in range(rows):
            for j in range(nu):
                a, b = i * nu + j, i * nu + (j + 1) % nu
                F.append((a, b, b + nu, a + nu)); UV.append(((rr * j / nu * 6.28, rr * i / rows * 3.14), (rr * (j + 1) / nu * 6.28, rr * i / rows * 3.14), (rr * (j + 1) / nu * 6.28, rr * (i + 1) / rows * 3.14), (rr * j / nu * 6.28, rr * (i + 1) / rows * 3.14)))
        if half: F.append(tuple(range(nu - 1, -1, -1))); UV.append(tuple((V[k][0], V[k][1]) for k in range(nu - 1, -1, -1)))
        return s.add(V, F, UV, mat, smooth, M)

    def sheet(s, fn, nx, ny, mat, M=None, size=(1.0, 1.0), thick=0.006, smooth=True):
        """A thin two-sided sheet; fn(u, v) -> (x, y, z) for u, v in 0..1 (cloth, mats, awnings)."""
        V, F, UV = [], [], []
        P = [[mathutils.Vector(fn(i / nx, j / ny)) for i in range(nx + 1)] for j in range(ny + 1)]
        def nrm(i, j):
            a = P[j][min(i + 1, nx)] - P[j][max(i - 1, 0)]; b = P[min(j + 1, ny)][i] - P[max(j - 1, 0)][i]
            n = a.cross(b); return n.normalized() if n.length > 1e-9 else mathutils.Vector((0, 0, 1))
        for side in (1, -1):
            for j in range(ny + 1):
                for i in range(nx + 1): V.append(tuple(P[j][i] + nrm(i, j) * thick * 0.5 * side))
        off = (nx + 1) * (ny + 1)
        for side in (0, 1):
            for j in range(ny):
                for i in range(nx):
                    a = side * off + j * (nx + 1) + i; q = (a, a + 1, a + nx + 2, a + nx + 1)
                    if side: q = tuple(reversed(q))
                    F.append(q); UV.append(tuple((((k - side * off) % (nx + 1)) / nx * size[0], ((k - side * off) // (nx + 1)) / ny * size[1]) for k in q))
        return s.add(V, F, UV, mat, smooth, M)

    def disc(s, r, h, mat, M=None, n=10, wob=0.0, bevel=0.3):
        b = h * bevel
        return s.lathe([(0, 0), (r - b, 0), (r, b), (r, h - b), (r - b, h), (0, h)], mat, n=n, M=M, cap0=False, wob=wob)

    # -------------------------------------------------- pieces used by several props
    def pot(s, x, y, z=0.0, h=0.4, r=None, mat='clay', kind='matka', rot=0.0, n=18, open_=True, tilt=(0, 0)):
        """A wheel-made pot standing at (x, y, z), height h: matka (round water pot), jar, bowl, lota, dish."""
        r = r or h * 0.48
        if kind == 'matka':
            P = [(0, 0), (r * 0.30, 0.0), (r * 0.62, h * 0.08), (r * 0.92, h * 0.28), (r, h * 0.45), (r * 0.90, h * 0.66), (r * 0.62, h * 0.82),
                 (r * 0.45, h * 0.90), (r * 0.50, h * 0.96), (r * 0.56, h), (r * 0.47, h * 0.99), (r * 0.42, h * 0.9)]
        elif kind == 'jar':
            P = [(0, 0), (r * 0.45, 0.0), (r * 0.78, h * 0.12), (r * 0.98, h * 0.4), (r, h * 0.55), (r * 0.86, h * 0.8), (r * 0.58, h * 0.92),
                 (r * 0.56, h * 0.97), (r * 0.62, h), (r * 0.52, h * 0.99), (r * 0.48, h * 0.92)]
        elif kind == 'lota':
            P = [(0, 0), (r * 0.5, 0), (r * 0.85, h * 0.15), (r, h * 0.38), (r * 0.8, h * 0.62), (r * 0.42, h * 0.75), (r * 0.40, h * 0.88), (r * 0.58, h), (r * 0.5, h * 0.98), (r * 0.36, h * 0.85)]
        elif kind == 'bowl':
            P = [(0, 0), (r * 0.45, 0), (r * 0.5, h * 0.08), (r * 0.82, h * 0.45), (r, h), (r * 0.93, h), (r * 0.74, h * 0.5), (r * 0.35, h * 0.2), (0, h * 0.18)]
        elif kind == 'dish':
            P = [(0, 0), (r * 0.5, 0), (r * 0.62, h * 0.3), (r, h), (r * 0.95, h), (r * 0.55, h * 0.45), (0, h * 0.4)]
        M = T((x, y, z), (tilt[0], tilt[1], rot))
        s.lathe(P, mat, n=n, M=M, cap1=open_ and kind in ('matka', 'jar', 'lota'), wob=0.015)
        if kind in ('matka', 'jar', 'lota') and open_:                            # the dark inside of the mouth
            s.lathe([(P[-1][0] * 0.98, P[-1][1] + 0.002), (0, P[-1][1] + 0.002)], 'shadow', n=n, M=M, cap0=False)

    def basket(s, x, y, z=0.0, r=0.3, h=0.28, fill=None, rot=0.0, upside=False, mat='basket', n=16, flare=1.18):
        P = [(0, 0), (r * 0.92 / flare, 0.0), (r * 0.98 / flare, h * 0.15), (r, h), (r * 0.95, h), (r * 0.9 / flare, h * 0.2), (0, h * 0.1)]
        M = T((x, y, z + (h if upside else 0)), (math.pi if upside else 0, 0, rot))
        s.lathe(P, mat, n=n, M=M, cap0=True)
        s.tube([(r * 1.0 * math.cos(a), r * 1.0 * math.sin(a), h) for a in [2 * math.pi * k / n for k in range(n)]], 0.018, mat, n=5, closed=True, M=M)
        if fill:
            s.ellip((r * 0.93, r * 0.93, h * 0.5), fill, M=T((x, y, z + h * 0.82), (0, 0, rot)), nu=14, nv=5, noise=0.08, half=True, freq=5)

    def cloth_drape(s, x0, x1, z, mat, drop=0.9, y=0.0, sway=0.04, nx=8, ny=6, M=None):
        """A cloth hung over a rope between x0 and x1 at height z (both sides hanging)."""
        ph = s.R.uniform(0, 6.28)
        def fn(u, v):
            x = x0 + (x1 - x0) * u; side = 1 if v > 0.5 else -1; t = abs(v - 0.5) * 2
            dz = drop * t; yy = y + side * (0.015 + 0.05 * math.sin(t * 1.6)) + sway * math.sin(ph + u * 7 + t * 2) * t
            return (x, yy, z - dz + 0.02 * math.sin(u * 9 + ph) * t)
        s.sheet(fn, nx, ny * 2, mat, M=M, size=(abs(x1 - x0), drop * 2), thick=0.004)

    def rope_between(s, a, b, sag=0.1, r=0.008, mat='rope', k=10, M=None):
        pts = []
        for i in range(k + 1):
            t = i / k; pts.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t - sag * 4 * t * (1 - t)))
        s.tube(pts, r, mat, n=5, M=M)

    def forked_post(s, x, y, h=1.9, r=0.05, mat='wood_pole', rot=0.0):
        s.pole((x, y, -0.05), (x, y, h * 0.86), r, mat, r1=r * 0.85, wob=0.02)
        c, sn = math.cos(rot), math.sin(rot)
        for sd in (-1, 1): s.pole((x, y, h * 0.84), (x + c * sd * 0.12, y + sn * sd * 0.12, h), r * 0.6, mat, n=5, segs=2)

# ================================================================ procedural materials
# name: (colours from dark to light, roughness (lo, hi), metal, pattern, pattern scale, bump strength, extras)
MATS = {
    'wood':        dict(cols=[(0.10, 0.065, 0.04), (0.20, 0.135, 0.08), (0.30, 0.22, 0.14), (0.38, 0.31, 0.22)], rough=(0.72, 0.9), pat='grain', sc=(70, 2.5), bump=0.35),
    'wood_old':    dict(cols=[(0.12, 0.10, 0.08), (0.24, 0.20, 0.155), (0.36, 0.31, 0.25), (0.46, 0.41, 0.34)], rough=(0.8, 0.95), pat='grain', sc=(55, 2.0), bump=0.45),
    'wood_pole':   dict(cols=[(0.09, 0.07, 0.05), (0.18, 0.14, 0.10), (0.27, 0.22, 0.16), (0.34, 0.28, 0.21)], rough=(0.8, 0.95), pat='grain', sc=(30, 1.2), bump=0.55),
    'wood_dark':   dict(cols=[(0.05, 0.03, 0.02), (0.10, 0.06, 0.035), (0.16, 0.10, 0.06)], rough=(0.6, 0.8), pat='grain', sc=(80, 3), bump=0.25),
    'clay':        dict(cols=[(0.16, 0.06, 0.03), (0.30, 0.12, 0.055), (0.40, 0.17, 0.08), (0.48, 0.23, 0.12)], rough=(0.7, 0.88), pat='pottery', sc=(3.0, 90), bump=0.12),
    'clay_red':    dict(cols=[(0.22, 0.05, 0.03), (0.38, 0.09, 0.05), (0.48, 0.14, 0.07)], rough=(0.45, 0.65), pat='pottery', sc=(3.0, 90), bump=0.08),
    'clay_grey':   dict(cols=[(0.15, 0.15, 0.15), (0.26, 0.26, 0.255), (0.34, 0.335, 0.325)], rough=(0.5, 0.7), pat='pottery', sc=(3.0, 90), bump=0.08, paint=(0.025, 0.02, 0.02)),
    'clay_black':  dict(cols=[(0.015, 0.013, 0.012), (0.04, 0.035, 0.03), (0.09, 0.07, 0.055)], rough=(0.5, 0.8), pat='pottery', sc=(3.0, 90), bump=0.08),
    'clay_raw':    dict(cols=[(0.20, 0.13, 0.08), (0.33, 0.24, 0.16), (0.42, 0.32, 0.22)], rough=(0.85, 0.97), pat='crack', sc=(9, 9), bump=0.5),
    'mud':         dict(cols=[(0.24, 0.17, 0.11), (0.38, 0.29, 0.20), (0.47, 0.37, 0.27)], rough=(0.85, 0.97), pat='crack', sc=(5, 5), bump=0.45),
    'brick':       dict(cols=[(0.24, 0.09, 0.05), (0.36, 0.15, 0.08), (0.44, 0.22, 0.13)], rough=(0.8, 0.95), pat='brick', sc=(4.0, 12.0), bump=0.6),
    'stone':       dict(cols=[(0.20, 0.17, 0.14), (0.33, 0.29, 0.24), (0.44, 0.39, 0.32)], rough=(0.75, 0.92), pat='noise', sc=(9, 9), bump=0.5),
    'stone_dark':  dict(cols=[(0.09, 0.085, 0.08), (0.17, 0.16, 0.15), (0.25, 0.24, 0.22)], rough=(0.7, 0.9), pat='noise', sc=(14, 14), bump=0.6),
    'rope':        dict(cols=[(0.20, 0.15, 0.08), (0.36, 0.28, 0.16), (0.48, 0.39, 0.24)], rough=(0.85, 0.97), pat='twist', sc=(400, 260), bump=0.6),
    'cot_weave':   dict(cols=[(0.06, 0.045, 0.03), (0.30, 0.24, 0.15), (0.46, 0.38, 0.25), (0.56, 0.48, 0.33)], rough=(0.85, 0.97), pat='weave', sc=(110, 110), bump=1.0, gap=True),
    'jute':        dict(cols=[(0.22, 0.17, 0.09), (0.37, 0.29, 0.17), (0.47, 0.38, 0.24)], rough=(0.88, 0.98), pat='weave', sc=(260, 260), bump=0.5),
    'basket':      dict(cols=[(0.18, 0.11, 0.05), (0.36, 0.25, 0.12), (0.52, 0.39, 0.20)], rough=(0.75, 0.92), pat='weave', sc=(95, 95), bump=0.8),
    'wattle':      dict(cols=[(0.10, 0.08, 0.05), (0.22, 0.17, 0.11), (0.33, 0.27, 0.18)], rough=(0.8, 0.95), pat='weave', sc=(28, 18), bump=1.0),
    'mat':         dict(cols=[(0.30, 0.24, 0.12), (0.46, 0.38, 0.20), (0.58, 0.50, 0.30)], rough=(0.8, 0.92), pat='weave', sc=(140, 30), bump=0.5),
    'straw':       dict(cols=[(0.16, 0.11, 0.04), (0.36, 0.27, 0.10), (0.52, 0.41, 0.18), (0.64, 0.54, 0.28)], rough=(0.8, 0.95), pat='streak', sc=(70, 3), bump=1.0),
    'chaff':       dict(cols=[(0.30, 0.24, 0.10), (0.50, 0.42, 0.20), (0.62, 0.55, 0.30)], rough=(0.9, 1.0), pat='speck', sc=(90, 90), bump=0.6),
    'grain':       dict(cols=[(0.36, 0.25, 0.10), (0.56, 0.42, 0.18), (0.70, 0.56, 0.28)], rough=(0.65, 0.85), pat='speck', sc=(160, 160), bump=0.7),
    'rice':        dict(cols=[(0.55, 0.50, 0.40), (0.72, 0.68, 0.58), (0.82, 0.79, 0.70)], rough=(0.55, 0.75), pat='speck', sc=(200, 200), bump=0.5),
    'lentil':      dict(cols=[(0.40, 0.16, 0.05), (0.62, 0.30, 0.09), (0.72, 0.42, 0.14)], rough=(0.5, 0.7), pat='speck', sc=(170, 170), bump=0.5),
    'greens':      dict(cols=[(0.03, 0.07, 0.015), (0.08, 0.16, 0.03), (0.16, 0.26, 0.06)], rough=(0.55, 0.8), pat='speck', sc=(40, 40), bump=0.9),
    'brinjal':     dict(cols=[(0.03, 0.01, 0.03), (0.10, 0.03, 0.09), (0.16, 0.06, 0.15)], rough=(0.25, 0.45), pat='noise', sc=(20, 20), bump=0.05),
    'gourd':       dict(cols=[(0.14, 0.20, 0.06), (0.30, 0.38, 0.14), (0.45, 0.52, 0.25)], rough=(0.35, 0.55), pat='streak', sc=(40, 6), bump=0.1),
    'onion':       dict(cols=[(0.25, 0.06, 0.05), (0.44, 0.14, 0.10), (0.56, 0.26, 0.18)], rough=(0.35, 0.55), pat='streak', sc=(60, 8), bump=0.1),
    'dung':        dict(cols=[(0.07, 0.05, 0.03), (0.15, 0.11, 0.07), (0.24, 0.19, 0.13)], rough=(0.9, 1.0), pat='speck', sc=(45, 45), bump=0.9),
    'ash':         dict(cols=[(0.16, 0.15, 0.14), (0.35, 0.34, 0.32), (0.50, 0.49, 0.46)], rough=(0.95, 1.0), pat='noise', sc=(25, 25), bump=0.2),
    'soot':        dict(cols=[(0.01, 0.01, 0.01), (0.03, 0.025, 0.02), (0.07, 0.05, 0.04)], rough=(0.7, 0.95), pat='noise', sc=(12, 12), bump=0.2),
    'ember':       dict(cols=[(0.05, 0.02, 0.01), (0.35, 0.06, 0.01), (0.9, 0.35, 0.05)], rough=(0.8, 0.95), pat='noise', sc=(30, 30), bump=0.2),
    'copper':      dict(cols=[(0.35, 0.12, 0.06), (0.62, 0.30, 0.17), (0.80, 0.45, 0.28)], rough=(0.35, 0.55), metal=0.55, pat='noise', sc=(9, 9), bump=0.05),
    'bronze':      dict(cols=[(0.30, 0.20, 0.07), (0.58, 0.42, 0.18), (0.74, 0.58, 0.30)], rough=(0.32, 0.5), metal=0.55, pat='noise', sc=(9, 9), bump=0.05),
    'leather':     dict(cols=[(0.07, 0.035, 0.02), (0.16, 0.08, 0.04), (0.24, 0.13, 0.07)], rough=(0.55, 0.75), pat='noise', sc=(30, 30), bump=0.3),
    'hide':        dict(cols=[(0.20, 0.13, 0.08), (0.38, 0.27, 0.17), (0.50, 0.40, 0.28)], rough=(0.6, 0.8), pat='noise', sc=(6, 6), bump=0.3),
    'water':       dict(cols=[(0.015, 0.022, 0.02), (0.03, 0.045, 0.04)], rough=(0.04, 0.08), pat='noise', sc=(6, 6), bump=0.05),
    'shadow':      dict(cols=[(0.01, 0.008, 0.006), (0.02, 0.016, 0.012)], rough=(0.9, 1.0), pat='noise', sc=(5, 5), bump=0.0),
    'cloth_white': dict(cols=[(0.48, 0.45, 0.38), (0.66, 0.63, 0.55), (0.74, 0.72, 0.65)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25),
    'cloth_indigo':dict(cols=[(0.015, 0.025, 0.07), (0.04, 0.07, 0.17), (0.08, 0.12, 0.25)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25, stripe=(0.55, 0.45, 0.32)),
    'cloth_madder':dict(cols=[(0.14, 0.02, 0.015), (0.32, 0.05, 0.03), (0.44, 0.10, 0.05)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25, stripe=(0.55, 0.40, 0.10)),
    'cloth_yellow':dict(cols=[(0.36, 0.20, 0.02), (0.62, 0.40, 0.05), (0.74, 0.55, 0.12)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25, stripe=(0.30, 0.05, 0.03)),
    'cloth_ochre': dict(cols=[(0.22, 0.09, 0.03), (0.42, 0.19, 0.07), (0.54, 0.29, 0.12)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25),
    'cloth_green': dict(cols=[(0.03, 0.06, 0.03), (0.08, 0.15, 0.07), (0.14, 0.22, 0.10)], rough=(0.85, 0.95), pat='cloth', sc=(900, 900), bump=0.25, stripe=(0.6, 0.5, 0.3)),
    'awning':      dict(cols=[(0.18, 0.13, 0.07), (0.32, 0.24, 0.14), (0.42, 0.33, 0.20)], rough=(0.85, 0.95), pat='cloth', sc=(500, 500), bump=0.3, stripe=(0.20, 0.05, 0.03), stain=0.6),
    'flower_white':dict(cols=[(0.55, 0.55, 0.48), (0.80, 0.80, 0.72)], rough=(0.6, 0.8), pat='noise', sc=(60, 60), bump=0.2),
    'flower_red':  dict(cols=[(0.30, 0.01, 0.01), (0.60, 0.04, 0.02)], rough=(0.5, 0.7), pat='noise', sc=(60, 60), bump=0.2),
    'vermilion':   dict(cols=[(0.30, 0.02, 0.005), (0.55, 0.06, 0.01), (0.65, 0.12, 0.03)], rough=(0.7, 0.9), pat='noise', sc=(25, 25), bump=0.3),
    'target':      dict(cols=[(0.48, 0.45, 0.38), (0.66, 0.63, 0.55)], rough=(0.85, 0.95), pat='rings', sc=(1, 1), bump=0.3),
    'leaf':        dict(cols=[(0.02, 0.05, 0.01), (0.06, 0.12, 0.025), (0.12, 0.20, 0.05)], rough=(0.5, 0.7), pat='noise', sc=(30, 30), bump=0.3),
}

def make_mat(name):
    """A Cycles node material from MATS: pattern -> colour ramp, per-part tint, dust at the ground, roughness, bump."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    p = MATS[name]; m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links
    pr = N['Principled BSDF']; m['metal'] = float(p.get('metal', 0.0))
    def n(t, **kw):
        x = N.new(t)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def math_(op, a, b=None, clamp=False):
        x = n('ShaderNodeMath', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: L.new(v, x.inputs[i])
        return x.outputs[0]
    uv = n('ShaderNodeUVMap', uv_map='proc'); tc = n('ShaderNodeTexCoord'); at = n('ShaderNodeAttribute', attribute_name='prand', attribute_type='GEOMETRY')
    sep = n('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0], sep.inputs[0]); U, Vv = sep.outputs[0], sep.outputs[1]
    sx, sy = p['sc']
    def noise(vec, scale, det=6, rough=0.6, w=None):
        t = n('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = det; t.inputs['Roughness'].default_value = rough
        L.new(vec, t.inputs['Vector']); return t.outputs['Fac']
    def comb(x, y, z=None):
        c = n('ShaderNodeCombineXYZ')
        for i, v in enumerate((x, y, z)):
            if v is None: continue
            if isinstance(v, (int, float)): c.inputs[i].default_value = v
            else: L.new(v, c.inputs[i])
        return c.outputs[0]
    # offset the proc coordinates by the part random so neighbour parts do not repeat
    off = math_('MULTIPLY', at.outputs['Fac'], 37.0)
    Uo, Vo = math_('ADD', U, off), math_('ADD', Vv, math_('MULTIPLY', off, 0.7))
    obj = tc.outputs['Object']; pat = p['pat']; bumpf = None
    if pat == 'grain':
        f1 = noise(comb(math_('MULTIPLY', Uo, sx), math_('MULTIPLY', Vo, sy), at.outputs['Fac']), 1.0, 8, 0.65)
        f2 = noise(obj, 5.0, 4, 0.5); f = math_('ADD', math_('MULTIPLY', f1, 0.7), math_('MULTIPLY', f2, 0.3))
        cr = noise(comb(math_('MULTIPLY', Uo, sx * 3), math_('MULTIPLY', Vo, sy * 0.3), 0.0), 1.0, 2, 0.5)
        crack = math_('GREATER_THAN', cr, 0.68); f = math_('SUBTRACT', f, math_('MULTIPLY', crack, 0.25)); bumpf = f
    elif pat == 'pottery':
        f1 = noise(obj, sx, 4, 0.55); ridge = math_('SINE', math_('MULTIPLY', Vo, sy)); f = math_('ADD', f1, math_('MULTIPLY', ridge, 0.03))
        bumpf = math_('ADD', math_('MULTIPLY', ridge, 0.4), noise(obj, 40, 3, 0.5))
        fire = noise(obj, 1.6, 2, 0.5); f = math_('SUBTRACT', f, math_('MULTIPLY', math_('GREATER_THAN', fire, 0.62), 0.2))
    elif pat == 'crack':
        vo = n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE'); vo.inputs['Scale'].default_value = sx; L.new(obj, vo.inputs['Vector'])
        edge = math_('LESS_THAN', vo.outputs['Distance'], 0.03); f1 = noise(obj, 3.0, 6, 0.6)
        f = math_('SUBTRACT', f1, math_('MULTIPLY', edge, 0.3)); bumpf = math_('SUBTRACT', noise(obj, 20, 4, 0.6), math_('MULTIPLY', edge, 0.6))
    elif pat == 'brick':
        b = n('ShaderNodeTexBrick'); b.inputs['Scale'].default_value = 1.0; b.inputs['Mortar Size'].default_value = 0.012; b.inputs['Brick Width'].default_value = 0.28; b.inputs['Row Height'].default_value = 0.085
        b.inputs['Color1'].default_value = (0.75, 0.75, 0.75, 1); b.inputs['Color2'].default_value = (0.95, 0.95, 0.95, 1); b.inputs['Mortar'].default_value = (0.3, 0.3, 0.3, 1)
        L.new(comb(Uo, Vo, 0.0), b.inputs['Vector']); bw = n('ShaderNodeRGBToBW'); L.new(b.outputs['Color'], bw.inputs[0])
        f = math_('MULTIPLY', bw.outputs[0], math_('ADD', 0.55, math_('MULTIPLY', noise(obj, 8, 5, 0.6), 0.6))); bumpf = math_('ADD', b.outputs['Fac'], math_('MULTIPLY', noise(obj, 30, 3, 0.6), 0.3))
    elif pat == 'twist':
        s_ = math_('SINE', math_('ADD', math_('MULTIPLY', Uo, sx), math_('MULTIPLY', Vo, sy))); f = math_('ADD', 0.5, math_('MULTIPLY', s_, 0.35))
        f = math_('ADD', math_('MULTIPLY', f, 0.8), math_('MULTIPLY', noise(obj, 30, 3, 0.5), 0.2)); bumpf = s_
    elif pat in ('weave', 'cloth'):
        a = math_('SINE', math_('MULTIPLY', Uo, sx)); b = math_('SINE', math_('MULTIPLY', Vo, sy))
        ch = math_('MULTIPLY', math_('SINE', math_('MULTIPLY', Uo, sx * 0.5)), math_('SINE', math_('MULTIPLY', Vo, sy * 0.5)))
        w = math_('ADD', math_('MULTIPLY', math_('GREATER_THAN', ch, 0.0), math_('ABSOLUTE', b)), math_('MULTIPLY', math_('LESS_THAN', ch, 0.0), math_('ABSOLUTE', a)))
        f = math_('ADD', math_('MULTIPLY', w, 0.35 if pat == 'weave' else 0.12), math_('MULTIPLY', noise(obj, 6 if pat == 'weave' else 4, 5, 0.6), 0.65 if pat == 'weave' else 0.88))
        bumpf = w
        if p.get('gap'):                                                             # see-through holes between the cords (dark)
            hole = math_('MULTIPLY', math_('LESS_THAN', math_('ABSOLUTE', a), 0.35), math_('LESS_THAN', math_('ABSOLUTE', b), 0.35))
            f = math_('MULTIPLY', f, math_('SUBTRACT', 1.0, hole)); bumpf = math_('SUBTRACT', w, hole)
    elif pat == 'streak':
        f = noise(comb(math_('MULTIPLY', Uo, sx), math_('MULTIPLY', Vo, sy), 0.0), 1.0, 7, 0.7)
        f = math_('ADD', math_('MULTIPLY', f, 0.8), math_('MULTIPLY', noise(obj, 4, 3, 0.5), 0.2)); bumpf = f
    elif pat == 'speck':
        vo = n('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = sx; L.new(obj, vo.inputs['Vector'])
        f = math_('ADD', math_('MULTIPLY', vo.outputs['Distance'], 0.8), math_('MULTIPLY', noise(obj, 8, 4, 0.5), 0.4)); bumpf = math_('SUBTRACT', 1.0, vo.outputs['Distance'])
    elif pat == 'rings':
        f = noise(obj, 40, 4, 0.6); bumpf = f
    else:
        f = noise(obj, sx, 6, 0.6); bumpf = f
    ramp = n('ShaderNodeValToRGB'); cr = ramp.color_ramp; cols = p['cols']
    for i, c in enumerate(cols):
        pos = 0.36 + 0.28 * i / max(1, len(cols) - 1)
        if i < len(cr.elements): cr.elements[i].position = pos; cr.elements[i].color = (*c, 1)
        else: e = cr.elements.new(pos); e.color = (*c, 1)
    L.new(f, ramp.inputs[0]); col = ramp.outputs[0]
    if pat == 'rings':                                                              # painted target face: rings by distance from the centre
        k = math_('FRACT', math_('MULTIPLY', Vv, 3.2)); ring = math_('GREATER_THAN', k, 0.5)
        mx = n('ShaderNodeMix', data_type='RGBA'); L.new(ring, mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (0.32, 0.04, 0.02, 1)
        eye = math_('LESS_THAN', Vv, 0.07); mx2 = n('ShaderNodeMix', data_type='RGBA'); L.new(eye, mx2.inputs[0]); L.new(mx.outputs[2], mx2.inputs[6]); mx2.inputs[7].default_value = (0.02, 0.02, 0.02, 1); col = mx2.outputs[2]
    if p.get('paint'):                                                               # black painted bands and dots (PGW)
        band = math_('LESS_THAN', math_('FRACT', math_('MULTIPLY', Vv, 9.0)), 0.07)
        dots = math_('MULTIPLY', math_('GREATER_THAN', math_('MULTIPLY', math_('SINE', math_('MULTIPLY', U, 60)), math_('SINE', math_('MULTIPLY', Vv, 60))), 0.82), math_('GREATER_THAN', math_('FRACT', math_('MULTIPLY', Vv, 4.5)), 0.6))
        pm = math_('MAXIMUM', band, dots); mx = n('ShaderNodeMix', data_type='RGBA'); L.new(pm, mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (*p['paint'], 1); col = mx.outputs[2]
    if p.get('stripe'):                                                              # a woven border stripe near the cloth edges
        e = math_('LESS_THAN', math_('FRACT', math_('MULTIPLY', Vv, 1.2)), 0.08)
        mx = n('ShaderNodeMix', data_type='RGBA'); L.new(e, mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (*p['stripe'], 1); col = mx.outputs[2]
    if p.get('stain'):
        st = math_('MULTIPLY', math_('GREATER_THAN', noise(obj, 1.5, 3, 0.6), 0.6), p['stain'])
        mx = n('ShaderNodeMix', data_type='RGBA', blend_type='MULTIPLY'); L.new(st, mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (0.55, 0.45, 0.35, 1); col = mx.outputs[2]
    hs = n('ShaderNodeHueSaturation'); L.new(col, hs.inputs['Color'])                # each part a little different
    L.new(math_('ADD', 0.5, math_('MULTIPLY', math_('SUBTRACT', at.outputs['Fac'], 0.5), 0.03)), hs.inputs['Hue'])
    L.new(math_('ADD', 0.86, math_('MULTIPLY', at.outputs['Fac'], 0.28)), hs.inputs['Value']); col = hs.outputs[0]
    if name not in ('water', 'shadow', 'ember'):                                     # dust and dirt near the ground
        sz = n('ShaderNodeSeparateXYZ'); L.new(obj, sz.inputs[0])
        g = math_('MULTIPLY', math_('SUBTRACT', 1.0, math_('MULTIPLY', sz.outputs[2], 5.0), clamp=True), math_('ADD', 0.55, math_('MULTIPLY', noise(obj, 6, 4, 0.6), 0.5)))
        mx = n('ShaderNodeMix', data_type='RGBA'); L.new(math_('MULTIPLY', g, 0.6, clamp=True), mx.inputs[0]); L.new(col, mx.inputs[6]); mx.inputs[7].default_value = (0.24, 0.19, 0.14, 1); col = mx.outputs[2]
    L.new(col, pr.inputs['Base Color'])
    rr = n('ShaderNodeMapRange'); L.new(f, rr.inputs[0]); rr.inputs[3].default_value = p['rough'][1]; rr.inputs[4].default_value = p['rough'][0]; L.new(rr.outputs[0], pr.inputs['Roughness'])
    pr.inputs['Metallic'].default_value = m['metal']
    if p.get('bump', 0) > 0 and bumpf is not None:
        bp = n('ShaderNodeBump'); bp.inputs['Strength'].default_value = min(1.0, p['bump']); bp.inputs['Distance'].default_value = 0.004; L.new(bumpf, bp.inputs['Height']); L.new(bp.outputs[0], pr.inputs['Normal'])
    if name == 'ember': pr.inputs['Emission Color'].default_value = (1.0, 0.35, 0.05, 1); pr.inputs['Emission Strength'].default_value = 0.0
    return m

# ================================================================ the prop builders (each fills a Kit; front towards -Y)
def b_water_pot(k):
    k.lathe([(0.0, 0.0), (0.12, 0.0), (0.13, 0.025), (0.11, 0.05), (0.07, 0.05), (0.06, 0.03)], 'straw', n=12, cap0=False)
    k.pot(0, 0, 0.03, h=0.42, mat='clay')

def b_pot_stack(k):
    k.lathe([(0.0, 0.0), (0.14, 0.0), (0.15, 0.03), (0.12, 0.06), (0.08, 0.06)], 'straw', n=12, cap0=False)
    k.pot(0, 0, 0.04, h=0.46, mat='clay'); k.pot(0.0, 0.0, 0.43, h=0.36, mat='clay_red', tilt=(0.04, 0.02)); k.pot(0.0, 0.0, 0.74, h=0.26, mat='clay')
    k.pot(0.0, 0.0, 0.985, h=0.07, r=0.075, mat='clay_red', kind='bowl')

def b_storage_jar(k):
    k.pot(0, 0, 0, h=0.92, r=0.36, mat='clay_grey', kind='jar', n=18)
    k.pot(0, 0, 0.905, h=0.08, r=0.21, mat='clay', kind='dish', rot=0.3)
    k.lathe([(0.0, 0.0), (0.38, 0.0), (0.40, 0.03), (0.30, 0.05), (0.0, 0.05)], 'mud', n=16, cap0=False, wob=0.04)

def b_pot_group(k):
    k.pot(-0.28, 0.05, 0, h=0.44, mat='clay'); k.pot(0.16, 0.12, 0, h=0.38, mat='clay_red', rot=1)
    k.pot(-0.05, 0.38, 0, h=0.62, r=0.25, mat='clay_grey', kind='jar', n=16)
    k.pot(0.34, -0.22, 0, h=0.10, r=0.16, mat='clay_red', kind='bowl'); k.pot(0.34, -0.22, 0.05, h=0.10, r=0.155, mat='clay', kind='bowl')
    k.pot(-0.02, -0.28, 0, h=0.2, r=0.085, mat='copper', kind='lota'); k.pot(0.48, 0.24, 0, h=0.06, r=0.17, mat='clay', kind='dish')
    k.pot(0.40, 0.36, 0.0, h=0.32, mat='clay', tilt=(1.35, 0.0), rot=0.4)          # one lying on its side

def b_grain_basket(k):
    k.basket(0, 0, 0, r=0.3, h=0.26, fill='grain')
    k.pot(0.24, -0.22, 0.0, h=0.05, r=0.07, mat='wood_dark', kind='bowl')            # a wooden measure

def b_basket_stack(k):
    for i, (r, h) in enumerate(((0.34, 0.28), (0.31, 0.26), (0.28, 0.24))):
        k.basket(0.02 * i, -0.01 * i, i * 0.075, r=r, h=h, upside=True, rot=i * 0.7)
    k.basket(0.45, 0.1, 0.0, r=0.22, h=0.12, fill='rice')

def b_winnowing_tray(k):
    W, D = 0.6, 0.55
    def fn(u, v):
        x = (u - 0.5) * W * (1.0 - 0.25 * v); y = (v - 0.5) * D
        edge = max(0.0, abs(u - 0.5) * 2 - 0.7) / 0.3
        z = 0.012 + 0.11 * v ** 2.2 + 0.07 * edge ** 2 * (0.2 + v)
        return (x, y, z)
    k.sheet(fn, 10, 10, 'basket', size=(W, D), thick=0.01)
    k.tube([((u - 0.5) * W * (1.0 - 0.25), 0.5 * D, 0.125 + 0.0) for u in (0.0, 0.5, 1.0)], 0.012, 'basket', n=5)
    k.ellip((0.14, 0.11, 0.025), 'grain', M=T((0.02, -0.08, 0.012)), nu=10, nv=4, noise=0.2, half=True, freq=6)

def b_charpai(k):
    L_, W_, H_ = 1.9, 0.92, 0.44
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (L_ / 2 - 0.04), sy * (W_ / 2 - 0.04)
            k.lathe([(0.0, 0.0), (0.035, 0.0), (0.04, 0.05), (0.055, 0.1), (0.04, 0.17), (0.05, 0.24), (0.045, 0.30), (0.04, H_ + 0.04), (0.0, H_ + 0.06)], 'wood_dark', n=8, M=T((x, y, 0)), cap0=False)
    for sy in (-1, 1): k.box((L_ + 0.06, 0.06, 0.07), 'wood', M=T((0, sy * (W_ / 2 - 0.04), H_ - 0.02)))
    for sx in (-1, 1): k.box((0.06, W_ - 0.06, 0.06), 'wood', M=T((sx * (L_ / 2 - 0.04), 0, H_ - 0.02)))
    def web(u, v):
        x, y = (u - 0.5) * (L_ - 0.12), (v - 0.5) * (W_ - 0.12); sag = 0.045 * math.sin(math.pi * u) * math.sin(math.pi * v)
        return (x, y, H_ - sag)
    k.sheet(web, 10, 6, 'cot_weave', size=(L_, W_), thick=0.012)
    def quilt(u, v):                                                               # folded quilt at the head end
        x, y = 0.55 + u * 0.32, (v - 0.5) * 0.78; return (x, y, H_ + 0.02 + 0.08 * math.sin(math.pi * u) ** 0.6)
    k.sheet(quilt, 6, 8, 'cloth_madder', size=(0.32, 0.78), thick=0.03)
    k.ellip((0.12, 0.26, 0.06), 'cloth_white', M=T((0.78, 0.0, H_ + 0.1)), nu=10, nv=5, noise=0.05)

def b_stool(k):
    for sx in (-1, 1):
        for sy in (-1, 1): k.box((0.04, 0.04, 0.15), 'wood_dark', M=T((sx * 0.17, sy * 0.17, 0.075)), taper=0.15)
    for sx in (-1, 1): k.box((0.42, 0.04, 0.04), 'wood_dark', M=T((0, sx * 0.17, 0.15)))
    for sx in (-1, 1): k.box((0.04, 0.42, 0.04), 'wood_dark', M=T((sx * 0.17, 0, 0.15)))
    k.sheet(lambda u, v: ((u - 0.5) * 0.34, (v - 0.5) * 0.34, 0.165 - 0.012 * math.sin(math.pi * u) * math.sin(math.pi * v)), 4, 4, 'jute', size=(0.34, 0.34), thick=0.01)

def b_mortar_pestle(k):
    k.lathe([(0.0, 0.0), (0.17, 0.0), (0.18, 0.04), (0.12, 0.12), (0.10, 0.22), (0.13, 0.33), (0.17, 0.42), (0.16, 0.45), (0.10, 0.45), (0.08, 0.36), (0.0, 0.33)], 'wood_old', n=14, cap0=False, wob=0.02)
    k.pole((0.12, 0.0, 0.43), (0.52, 0.06, 1.62), 0.032, 'wood_old', n=7)
    k.tube([(0.12 + 0.4 * t, 0.06 * t, 0.43 + 1.19 * t) for t in (0.0, 0.05)], 0.036, 'copper', n=7)
    k.ellip((0.2, 0.2, 0.02), 'rice', M=T((0, -0.25, 0)), nu=10, nv=3, noise=0.25, half=True)

def b_grindstone(k):
    k.ellip((0.42, 0.42, 0.015), 'cloth_white', M=T((0, 0, 0.0)), nu=14, nv=3, noise=0.1, half=True)
    k.disc(0.26, 0.08, 'stone_dark', M=T((0, 0, 0.01)), n=16, wob=0.02); k.disc(0.25, 0.07, 'stone_dark', M=T((0, 0, 0.09)), n=16, wob=0.02)
    k.pole((0.17, 0.0, 0.15), (0.17, 0.0, 0.33), 0.018, 'wood_dark', n=6, segs=1)
    k.ellip((0.12, 0.12, 0.03), 'rice', M=T((0.3, -0.2, 0.0)), nu=8, nv=3, noise=0.2, half=True)

def b_hearth(k):
    # U-shaped clay chulha, opening to the front (-Y), a sooty pot on top, ash and sticks in front
    for sx in (-1, 1): k.box((0.12, 0.46, 0.24), 'clay_raw', M=T((sx * 0.2, 0.0, 0.12)), taper=0.12)
    k.box((0.52, 0.12, 0.24), 'clay_raw', M=T((0, 0.2, 0.12)), taper=0.12)
    k.ellip((0.18, 0.18, 0.02), 'ash', M=T((0, 0.0, 0.0)), nu=10, nv=3, noise=0.2, half=True)
    k.ellip((0.34, 0.26, 0.018), 'ash', M=T((0, -0.36, 0.0)), nu=12, nv=3, noise=0.3, half=True)
    k.pot(0, 0.0, 0.2, h=0.26, r=0.2, mat='clay_black', kind='matka', open_=True)
    for i, (dx, a) in enumerate(((-0.07, -0.12), (0.0, 0.05), (0.07, 0.15))):
        k.pole((dx, -0.05, 0.04), (dx + math.sin(a) * 0.55, -0.6, 0.06), 0.022, 'wood_pole', n=6, segs=2)
    k.ellip((0.12, 0.08, 0.03), 'ember', M=T((0, -0.02, 0.02)), nu=8, nv=3, noise=0.3, half=True)
    for i in range(4): k.disc(0.1, 0.02, 'dung', M=T((0.42 + 0.02 * i, 0.15, 0.02 * i), (0.1, 0.05 * i, i)), n=8, wob=0.08)
    k.pot(-0.42, 0.12, 0, h=0.3, mat='clay'); k.pot(-0.38, -0.25, 0, h=0.06, r=0.12, mat='copper', kind='dish')
    k.socket('fx_smoke', (0, 0.0, 0.5))

def b_firewood_stack(k):
    R = k.R
    for layer in range(4):
        n_ = 6 - layer
        for i in range(n_):
            y = (i - (n_ - 1) / 2) * 0.1; z = 0.05 + layer * 0.085; L_ = R.uniform(0.9, 1.15); r = R.uniform(0.035, 0.05); x0 = R.uniform(-0.06, 0.06)
            k.pole((x0 - L_ / 2, y, z), (x0 + L_ / 2, y + R.uniform(-0.04, 0.04), z), r, 'wood_pole', n=7, segs=2, wob=0.015)
    for i in range(3): k.pole((-0.5 + i * 0.12, -0.42, 0.03), (-0.1 + i * 0.1, -0.62, 0.03), 0.025, 'wood_pole', n=6, segs=1)

def b_cloth_line(k):
    k.forked_post(-1.9, 0, 1.85, rot=0.0); k.forked_post(1.9, 0, 1.8, rot=0.0)
    k.rope_between((-1.9, 0, 1.78), (1.9, 0, 1.73), sag=0.12)
    def sag(x): t = (x + 1.9) / 3.8; return 1.78 - 0.05 * t - 0.12 * 4 * t * (1 - t)
    for (x0, x1, m, d) in ((-1.6, -0.75, 'cloth_white', 0.95), (-0.65, 0.25, 'cloth_madder', 0.8), (0.35, 0.95, 'cloth_indigo', 0.7), (1.05, 1.65, 'cloth_yellow', 0.85)):
        k.cloth_drape(x0, x1, sag((x0 + x1) / 2) + 0.01, m, drop=d)
    k.basket(0.6, -0.55, 0, r=0.26, h=0.2, fill=None)

def b_dung_cakes_drying(k):
    R = k.R
    for i in range(4):
        for j in range(4):
            x, y = (i - 1.5) * 0.27 + R.uniform(-0.03, 0.03), (j - 1.5) * 0.27 + R.uniform(-0.03, 0.03)
            k.disc(R.uniform(0.1, 0.12), 0.025, 'dung', M=T((x, y, 0), (R.uniform(-0.05, 0.05), R.uniform(-0.05, 0.05), R.uniform(0, 6))), n=9, wob=0.08)

def b_dung_cake_stack(k):
    k.lathe([(0.0, 0.0), (0.72, 0.0), (0.74, 0.25), (0.70, 0.6), (0.58, 0.95), (0.38, 1.2), (0.16, 1.33), (0.0, 1.36)], 'dung', n=18, cap0=False, wob=0.06)
    k.lathe([(0.0, 0.0), (0.42, 1.12), (0.3, 1.25), (0.14, 1.36), (0.0, 1.39)][1:], 'mud', n=18, cap0=False, wob=0.05)
    R = k.R
    for i in range(7):                                                            # loose cakes leaning on the stack
        a = R.uniform(-1.6, 1.6) - math.pi / 2; k.disc(0.11, 0.025, 'dung', M=T((0.78 * math.cos(a), 0.78 * math.sin(a), 0.12), (1.25, 0, a + math.pi / 2)), n=9, wob=0.08)

def b_dung_wall(k):
    k.box((2.0, 0.3, 1.1), 'mud', M=T((0, 0.0, 0.55)), taper=0.06)
    k.lathe([(0, 0), (0.17, 0), (0.12, 0.06), (0, 0.07)], 'mud', n=6, M=T((0, 0, 1.1), (0, 0, 0), (6.0, 1.0, 1.0)), cap0=False)
    R = k.R
    for i in range(5):
        for j in range(3):
            if R.random() < 0.18: continue
            x, z = -0.8 + i * 0.4 + R.uniform(-0.04, 0.04), 0.28 + j * 0.3 + R.uniform(-0.03, 0.03)
            k.disc(R.uniform(0.1, 0.12), 0.03, 'dung', M=T((x, -0.15, z), (math.pi / 2, 0, R.uniform(-0.1, 0.1))), n=9, wob=0.1)
    for i in range(6): k.disc(0.11, 0.025, 'dung', M=T((-0.6 + i * 0.25, -0.45, 0.0), (0, 0, i)), n=9, wob=0.08)

def b_straw_heap(k):
    k.lathe([(0.0, 0.0), (1.25, 0.0), (1.38, 0.3), (1.33, 0.6), (1.38, 0.85), (1.12, 1.3), (0.72, 1.85), (0.3, 2.2), (0.0, 2.3)], 'straw', n=22, cap0=False, wob=0.12)
    k.pole((0, 0, 1.9), (0.03, 0.02, 2.75), 0.035, 'wood_pole', n=6)
    k.tube([(0.31 * math.cos(a), 0.31 * math.sin(a), 2.19) for a in [6.283 * j / 10 for j in range(10)]], 0.025, 'rope', n=5, closed=True)
    R = k.R
    for i in range(5):
        a = R.uniform(0, 6.28); d = R.uniform(1.4, 1.7)
        k.ellip((0.35, 0.25, 0.09), 'straw', M=T((d * math.cos(a), d * math.sin(a), 0), (0, 0, a)), nu=8, nv=3, noise=0.3, half=True)

def b_grain_drying_mat(k):
    k.sheet(lambda u, v: ((u - 0.5) * 2.2, (v - 0.5) * 1.5, 0.006 + 0.01 * math.sin(u * 13) * math.sin(v * 7)), 8, 6, 'mat', size=(2.2, 1.5), thick=0.006)
    nz = Noise(5, 4, 3.0)
    k.sheet(lambda u, v: ((u - 0.5) * 1.8, (v - 0.5) * 1.15, 0.012 + 0.02 * max(0, nz(u * 2, v * 2, 0) + 0.3) * math.sin(math.pi * u) * math.sin(math.pi * v)), 10, 8, 'grain', size=(1.8, 1.15), thick=0.004)
    k.pole((0.7, -0.9, 0.04), (1.6, -1.05, 0.1), 0.02, 'wood_pole', n=6, segs=2); k.box((0.08, 0.5, 0.04), 'wood', M=T((0.66, -0.9, 0.04), (0, 0, -0.15)))

def b_sacks(k):
    R = k.R
    for (x, y, z, a) in ((-0.32, 0.0, 0.0, 0.2), (0.32, 0.05, 0.0, -0.1), (0.0, 0.42, 0.0, 1.6), (0.0, 0.05, 0.4, 0.05), (0.5, -0.45, 0.0, 0.8)):
        lay = z == 0.0 and R.random() < 0.5
        k.ellip((0.28, 0.2, 0.25), 'jute', M=T((x, y, z + 0.23), (0, 0, a)), nu=12, nv=8, noise=0.08, flatbot=True)
        k.lathe([(0.07, 0.0), (0.04, 0.05), (0.06, 0.12), (0.0, 0.13)], 'jute', n=7, M=T((x, y, z + 0.44), (0, 0.0, a)), cap0=False, wob=0.1)
        k.tube([(0.05 * math.cos(t), 0.05 * math.sin(t), 0.05) for t in [6.283 * j / 7 for j in range(7)]], 0.008, 'rope', n=4, closed=True, M=T((x, y, z + 0.44)))

def b_fodder_trough(k):
    k.lathe([(0.0, 0.0), (0.62, 0.0), (0.64, 0.3), (0.60, 0.36), (0.50, 0.36), (0.46, 0.2), (0.0, 0.18)], 'clay_raw', n=18, M=T((0, 0, 0), (0, 0, 0), (1.2, 0.75, 1.0)), cap0=False, wob=0.05)
    k.ellip((0.5, 0.5, 0.12), 'chaff', M=T((0, 0, 0.2), (0, 0, 0), (1.2, 0.75, 1.0)), nu=14, nv=4, noise=0.15, half=True, freq=5)

def b_water_trough(k):
    L_, W_, H_ = 1.6, 0.56, 0.45
    k.box((L_, W_, 0.08), 'stone', M=T((0, 0, 0.04)))
    for sy in (-1, 1): k.box((L_, 0.08, H_), 'stone', M=T((0, sy * (W_ / 2 - 0.04), H_ / 2)), taper=0.02)
    for sx in (-1, 1): k.box((0.08, W_ - 0.16, H_), 'stone', M=T((sx * (L_ / 2 - 0.04), 0, H_ / 2)))
    k.box((L_ - 0.16, W_ - 0.16, 0.01), 'water', M=T((0, 0, H_ - 0.07)))
    k.ellip((1.0, 0.55, 0.01), 'mud', M=T((0, -0.1, 0)), nu=14, nv=2, noise=0.25, half=True)

def b_tether_post(k):
    k.lathe([(0.0, 0.0), (0.065, 0.0), (0.06, 0.8), (0.07, 0.9), (0.075, 1.0), (0.05, 1.08), (0.0, 1.1)], 'wood_old', n=8, cap0=False, wob=0.06)
    k.tube([(0.07 * math.cos(t), 0.07 * math.sin(t), 0.75 + 0.012 * j) for j, t in enumerate([6.283 * j / 8 for j in range(17)])], 0.012, 'rope', n=5)
    k.tube([(0.07, 0.0, 0.76), (0.25, -0.1, 0.45), (0.45, -0.2, 0.05), (0.75, -0.25, 0.02), (0.9, -0.1, 0.02)], 0.012, 'rope', n=5)
    k.ellip((0.5, 0.5, 0.01), 'mud', M=T((0, 0, 0)), nu=12, nv=2, noise=0.3, half=True)

def b_hitching_rail(k):
    for x in (-1.25, 1.25): k.pole((x, 0, -0.05), (x, 0, 1.22), 0.07, 'wood_old', n=8, wob=0.02)
    k.pole((-1.4, 0, 1.05), (1.4, 0, 1.08), 0.05, 'wood_old', n=8, wob=0.015)
    for x in (-0.7, 0.4):
        k.tube([(x, 0.0, 1.13), (x + 0.04, -0.06, 1.05), (x, 0.0, 0.98), (x - 0.04, 0.06, 1.05), (x, 0.0, 1.13)], 0.01, 'rope', n=4)
        k.tube([(x, -0.05, 1.0), (x + 0.05, -0.12, 0.7), (x + 0.02, -0.15, 0.5)], 0.01, 'rope', n=4)
    k.ellip((1.8, 0.7, 0.01), 'mud', M=T((0, -0.2, 0)), nu=14, nv=2, noise=0.3, half=True)

def b_chicken_coop(k):
    k.lathe([(0.0, 0.0), (0.46, 0.0), (0.45, 0.12), (0.40, 0.3), (0.28, 0.44), (0.12, 0.5), (0.0, 0.51)], 'basket', n=16, cap0=False)
    k.tube([(0.46 * math.cos(a), 0.46 * math.sin(a), 0.02) for a in [6.283 * j / 16 for j in range(16)]], 0.02, 'basket', n=5, closed=True)
    k.ellip((0.13, 0.1, 0.08), 'stone', M=T((0.02, 0.0, 0.5)), nu=8, nv=5, noise=0.2)
    k.ellip((0.3, 0.2, 0.015), 'chaff', M=T((0.45, -0.3, 0.0)), nu=10, nv=2, noise=0.4, half=True)

def b_fence_wattle(k):
    for i in range(5): k.pole((-1.5 + i * 0.75, 0.0, -0.05), (-1.5 + i * 0.75, 0.0, 1.22 + k.R.uniform(-0.05, 0.05)), 0.035, 'wood_pole', n=6, wob=0.02)
    k.sheet(lambda u, v: ((u - 0.5) * 3.0, 0.03 * math.sin(u * 3.0 * math.pi * 4 / 3 + 0.5), 0.06 + v * 1.05), 16, 3, 'wattle', size=(3.0, 1.05), thick=0.03)

def b_fence_rail(k):
    for i in range(3): k.pole((-1.45 + i * 1.45, 0.0, -0.05), (-1.45 + i * 1.45, 0.0, 1.15), 0.05, 'wood_pole', n=7, wob=0.02)
    for z in (0.45, 0.95): k.pole((-1.55, 0.06, z), (1.55, 0.06, z + k.R.uniform(-0.04, 0.04)), 0.035, 'wood_pole', n=6, wob=0.03)

def b_well(k):
    ri, ro, h = 0.72, 0.98, 0.78
    k.lathe([(ri, -0.6), (ri, h - 0.04), (ri + 0.04, h), (ro - 0.04, h), (ro, h - 0.04), (ro + 0.02, 0.0)], 'brick', n=24, cap0=False, smooth=False)
    k.lathe([(0.0, -0.55), (ri, -0.55)], 'water', n=24, cap0=False)
    k.lathe([(0.0, 0.0), (1.75, 0.0), (1.8, 0.07), (1.7, 0.1), (ro + 0.05, 0.1)], 'brick', n=24, cap0=False, wob=0.02)
    k.ellip((1.9, 1.9, 0.004), 'water', M=T((0.3, -0.5, 0.101)), nu=14, nv=2, noise=0.35, half=True)    # wet stones by the drawing side
    for sx in (-1, 1): k.pole((sx * 1.2, 0.0, 0.08), (sx * 1.15, 0.0, 2.35), 0.085, 'wood_old', n=8, wob=0.02)
    k.pole((-1.38, 0.0, 2.3), (1.38, 0.0, 2.32), 0.07, 'wood_old', n=8)
    k.lathe([(0.0, -0.05), (0.16, -0.05), (0.18, -0.03), (0.14, 0.0), (0.18, 0.03), (0.16, 0.05), (0.0, 0.05)], 'wood_dark', n=14, M=T((0.0, 0.0, 2.08), (0, math.pi / 2, 0)), cap0=False)
    for sx in (-1, 1): k.box((0.04, 0.05, 0.28), 'wood_dark', M=T((sx * 0.09, 0.0, 2.18)))
    k.pole((-0.12, 0.0, 2.08), (0.12, 0.0, 2.08), 0.02, 'wood_dark', n=6, segs=1)
    k.tube([(0.0, -0.16, 2.08), (0.0, -0.2, 1.4), (0.0, -0.21, 0.9)], 0.012, 'rope', n=5)
    k.tube([(0.0, 0.16, 2.08), (0.05, 0.4, 1.2), (0.2, 0.7, 0.85), (0.45, 1.1, 0.12), (0.8, 1.2, 0.1)], 0.012, 'rope', n=5)
    k.lathe([(0.0, 0.0), (0.12, 0.0), (0.15, 0.05), (0.16, 0.18), (0.14, 0.24), (0.12, 0.23), (0.0, 0.21)], 'copper', n=12, M=T((0.0, -0.21, 0.66)), cap0=False)
    k.tube([(-0.15, -0.21, 0.88), (-0.1, -0.21, 0.98), (0.0, -0.21, 1.0), (0.1, -0.21, 0.98), (0.15, -0.21, 0.88)], 0.008, 'rope', n=4)
    k.pot(0.62, -0.58, h + 0.0, h=0.36, mat='clay'); k.pot(-1.3, -0.9, 0.1, h=0.42, mat='clay_red'); k.pot(-1.0, -1.3, 0.1, h=0.4, mat='clay')
    k.lathe([(0.0, 0.0), (0.12, 0.0), (0.13, 0.025), (0.11, 0.05), (0.07, 0.05)], 'straw', n=10, M=T((1.1, -1.25, 0.1)), cap0=False)

def b_shrine(k):
    k.box((1.0, 1.0, 0.32), 'brick', M=T((0, 0, 0.16)), taper=0.04)
    k.box((0.56, 0.45, 0.06), 'mud', M=T((0, 0.15, 0.35)))
    for sx in (-1, 1): k.box((0.1, 0.42, 0.5), 'mud', M=T((sx * 0.22, 0.16, 0.63)))
    k.box((0.54, 0.08, 0.5), 'mud', M=T((0, 0.34, 0.63)))
    k.lathe([(0.0, 0.0), (0.4, 0.0), (0.0, 0.32)], 'mud', n=4, M=T((0, 0.16, 0.88), (0, 0, math.pi / 4), (0.95, 0.85, 1.0)), cap0=True, smooth=False)
    k.ellip((0.09, 0.08, 0.15), 'vermilion', M=T((0, 0.15, 0.53)), nu=10, nv=7, noise=0.1)
    k.pot(0.0, -0.32, 0.32, h=0.03, r=0.05, mat='clay', kind='dish'); k.ellip((0.008, 0.008, 0.012), 'ember', M=T((0.04, -0.32, 0.36)), nu=5, nv=3)
    R = k.R
    for i in range(9):
        x, y = R.uniform(-0.35, 0.35), R.uniform(-0.45, -0.2); k.ellip((0.03, 0.03, 0.02), 'flower_white' if i % 3 else 'flower_red', M=T((x, y, 0.32)), nu=6, nv=3)
    k.pot(0.3, -0.25, 0.32, h=0.14, r=0.06, mat='copper', kind='lota')
    k.socket('fx_flame', (0.04, -0.32, 0.37))

def b_tree_platform(k):
    k.lathe([(0.5, 0.0), (0.5, 0.42), (0.55, 0.46), (1.95, 0.46), (2.0, 0.42), (2.05, 0.0)], 'mud', n=28, cap0=False, wob=0.02)
    k.lathe([(1.98, 0.0), (2.06, 0.0), (2.06, 0.2), (2.0, 0.2)], 'brick', n=28, cap0=False)
    k.lathe([(0.0, 0.3), (0.5, 0.3)], 'ash', n=16, cap0=False)
    k.pot(0.9, -0.6, 0.46, h=0.03, r=0.05, mat='clay', kind='dish'); k.ellip((0.008, 0.008, 0.012), 'ember', M=T((0.9, -0.6, 0.5)), nu=5, nv=3)
    k.ellip((0.08, 0.07, 0.11), 'vermilion', M=T((0.62, -0.25, 0.46)), nu=8, nv=6, noise=0.15)
    k.pot(-0.9, 0.7, 0.46, h=0.36, mat='clay'); k.pot(1.2, 0.5, 0.46, h=0.14, r=0.06, mat='copper', kind='lota')
    for i in range(5): k.ellip((0.03, 0.03, 0.02), 'flower_white' if i % 2 else 'flower_red', M=T((0.75 + 0.06 * i, -0.5 - 0.05 * i, 0.46)), nu=6, nv=3)
    k.tube([(0.53 * math.cos(a), 0.53 * math.sin(a), 1.05 + 0.02 * math.sin(a * 3)) for a in [6.283 * j / 14 for j in range(14)]], 0.012, 'cloth_madder', n=4, closed=True)
    k.tube([(0.52 * math.cos(a), 0.52 * math.sin(a), 1.12 + 0.02 * math.sin(a * 2)) for a in [6.283 * j / 14 for j in range(14)]], 0.01, 'cloth_white', n=4, closed=True)
    k.socket('socket_tree', (0, 0, 0.3)); k.socket('fx_flame', (0.9, -0.6, 0.51))

def _wheel(k, x, y, z, r, spoked, rot=0.0):
    M = T((x, y, z), (0, 0, rot))
    if spoked:
        n_ = 16; k.tube([(0.0, r * 0.93 * math.cos(a), r * 0.93 * math.sin(a)) for a in [6.283 * j / n_ for j in range(n_)]], 0.05, 'wood_dark', n=6, closed=True, M=M, flat=1.3)
        k.lathe([(0.0, -0.13), (0.07, -0.13), (0.1, -0.06), (0.1, 0.06), (0.07, 0.13), (0.0, 0.13)], 'wood_dark', n=10, M=M @ T(rot=(0, math.pi / 2, 0)), cap0=False)
        for j in range(12):
            a = 6.283 * j / 12; k.tube([(0.0, 0.08 * math.cos(a), 0.08 * math.sin(a)), (0.0, r * 0.88 * math.cos(a), r * 0.88 * math.sin(a))], [0.022, 0.016], 'wood', n=5, M=M, cap=False)
        k.tube([(0.0, r * 0.985 * math.cos(a), r * 0.985 * math.sin(a)) for a in [6.283 * j / n_ for j in range(n_)]], 0.018, 'bronze', n=4, closed=True, M=M, flat=1.8)
    else:
        P = [(0.0, -0.06), (r * 0.98, -0.06), (r, -0.045), (r, 0.045), (r * 0.98, 0.06), (0.25, 0.065), (0.17, 0.12), (0.0, 0.12)]
        k.lathe(P, 'wood_old', n=18, M=M @ T(rot=(0, math.pi / 2, 0)), cap0=False, wob=0.01, smooth=False)
        k.lathe([(0.0, -0.06), (0.17, -0.06), (0.24, -0.065), (0.17, -0.12), (0.0, -0.12)][::-1], 'wood_old', n=12, M=M @ T(rot=(0, math.pi / 2, 0)), cap0=False)
        for d in (-0.22, 0.22): k.box((0.03, 0.08, 2 * r * 0.92), 'wood_dark', M=M @ T((0.065, d, 0.0)))        # the cleats that hold the planks

def b_cart(k, spoked):
    r = 0.68 if spoked else 0.62; ax = 0.0; zb = r + 0.08
    for sx in (-1, 1): _wheel(k, sx * 0.86, ax, r, r, spoked)
    k.pole((-1.05, ax, r), (1.05, ax, r), 0.05, 'wood_dark', n=8, segs=2)
    k.box((1.35, 2.2, 0.08), 'wood_old', M=T((0, 0.25, zb)))
    for sx in (-1, 1):
        k.box((0.09, 2.6, 0.09), 'wood', M=T((sx * 0.62, 0.05, zb - 0.06)))
        for i in range(7): k.pole((sx * 0.64, -0.75 + i * 0.32, zb), (sx * 0.68, -0.75 + i * 0.32, zb + 0.55), 0.018, 'wood_pole', n=5, segs=1)
        k.pole((sx * 0.66, -0.8, zb + 0.53), (sx * 0.66, 1.33, zb + 0.53), 0.025, 'wood_pole', n=5)
    # the two shafts run forward (-Y) and meet at the yoke, which rests on the bullocks' necks
    yz = 0.98
    for sx in (-1, 1): k.tube([(sx * 0.55, 1.2, zb - 0.06), (sx * 0.5, -1.2, zb - 0.02), (sx * 0.22, -2.9, yz - 0.04), (sx * 0.06, -3.25, yz)], [0.05, 0.05, 0.045, 0.04], 'wood', n=7)
    k.pole((-0.95, -3.0, yz + 0.08), (0.95, -3.0, yz + 0.08), 0.055, 'wood', n=8, segs=3)
    for x in (-0.8, -0.32, 0.32, 0.8): k.pole((x, -3.0, yz - 0.25), (x, -3.0, yz + 0.24), 0.018, 'wood_dark', n=5, segs=1)
    k.lathe([(0.0, 0.0), (0.06, 0.0), (0.05, 0.3), (0.0, 0.32)], 'wood_dark', n=6, M=T((0, -2.75, 0.0)), cap0=False)         # prop stick under the yoke pole
    k.pole((0.0, -2.75, 0.3), (0.0, -2.8, yz - 0.08), 0.03, 'wood_dark', n=5, segs=1)
    if spoked:                                                                        # hooped mat hood
        def hood(u, v):
            a = math.pi * u; return (-0.66 * math.cos(a), -0.4 + v * 1.6, zb + 0.55 + 0.62 * math.sin(a))
        k.sheet(hood, 10, 4, 'mat', size=(2.1, 1.6), thick=0.015)
        for yy in (-0.4, 0.4, 1.2): k.tube([(-0.68 * math.cos(math.pi * u), yy, zb + 0.55 + 0.64 * math.sin(math.pi * u)) for u in [j / 8 for j in range(9)]], 0.02, 'wood_pole', n=5)
        k.ellip((0.5, 0.4, 0.15), 'straw', M=T((0.0, 0.9, zb + 0.05)), nu=10, nv=4, noise=0.2, half=True)
        k.pot(-0.3, -0.6, zb + 0.04, h=0.4, mat='clay'); k.pot(0.25, -0.65, zb + 0.04, h=0.36, mat='clay_red')
    else:
        for (x, y, z, a) in ((-0.3, 0.0, 0, 0.1), (0.3, 0.05, 0, -0.1), (-0.3, 0.6, 0, 0.05), (0.3, 0.62, 0, 0.0), (0.0, 0.3, 0.3, 1.5), (-0.25, 1.1, 0, 0.2)):
            k.ellip((0.27, 0.2, 0.22), 'jute', M=T((x, y, zb + 0.04 + z + 0.18), (0, 0, a + 1.5708)), nu=10, nv=6, noise=0.08, flatbot=True)
        k.tube([(-0.6, -0.3, zb + 0.55), (0.0, 0.2, zb + 0.75), (0.6, 0.7, zb + 0.55)], 0.012, 'rope', n=4)
    k.socket('socket_yoke', (0.0, -3.0, 0.0))

def b_cart_solid(k): b_cart(k, False)
def b_cart_spoked(k): b_cart(k, True)

def b_yoke(k):
    for x in (-0.6, 0.6): k.ellip((0.12, 0.1, 0.07), 'stone', M=T((x, 0, 0.0)), nu=8, nv=4, noise=0.2, half=True)
    k.tube([(-0.95, 0.0, 0.14), (-0.5, 0.0, 0.11), (0.0, 0.0, 0.12), (0.5, 0.0, 0.11), (0.95, 0.0, 0.14)], 0.055, 'wood', n=8)
    for x in (-0.8, -0.32, 0.32, 0.8): k.pole((x, 0.0, -0.05), (x + 0.02, 0.0, 0.42), 0.018, 'wood_dark', n=5, segs=1)
    for x in (-0.56, 0.56): k.tube([(x - 0.24, 0.0, 0.08), (x - 0.2, -0.12, 0.0), (x, -0.22, 0.01), (x + 0.2, -0.12, 0.0), (x + 0.24, 0.0, 0.08)], 0.012, 'rope', n=4)

def _stall(k, w=3.2, d=2.4):
    """Frame, sagging awning (high at the back, low at the front), low platform with a mat (front towards -Y)."""
    for px in (-w / 2, w / 2):
        k.pole((px, d / 2, -0.05), (px, d / 2, 2.55), 0.06, 'wood_pole', n=7, wob=0.015); k.pole((px, -d / 2, -0.05), (px, -d / 2, 2.0), 0.055, 'wood_pole', n=7, wob=0.015)
    k.pole((-w / 2 - 0.15, d / 2, 2.5), (w / 2 + 0.15, d / 2, 2.5), 0.045, 'wood_pole', n=6); k.pole((-w / 2 - 0.15, -d / 2, 1.95), (w / 2 + 0.15, -d / 2, 1.95), 0.045, 'wood_pole', n=6)
    def aw(u, v):
        x = (u - 0.5) * (w + 0.5); y = -d / 2 - 0.4 + v * (d + 0.55); z = 1.93 + v * 0.6 - 0.15 * math.sin(math.pi * v) - 0.04 * math.sin(math.pi * u * 3) ** 2
        return (x, y, z)
    k.sheet(aw, 10, 6, 'awning', size=(w + 0.5, d + 0.55), thick=0.008)
    k.box((w - 0.3, 1.2, 0.42), 'wood_old', M=T((0, 0.15, 0.21)))
    k.sheet(lambda u, v: ((u - 0.5) * (w - 0.2), 0.15 + (v - 0.5) * 1.3, 0.425), 6, 3, 'mat', size=(w - 0.2, 1.3), thick=0.006)
    k.box((0.5, 0.5, 0.2), 'cloth_madder', M=T((w / 2 - 0.5, 0.55, 0.53)))                   # the seller's cushion at the back

def b_stall_pottery(k):
    _stall(k); R = k.R; z = 0.43
    for i in range(6): k.pot(-1.3 + i * 0.42, 0.0 + R.uniform(-0.05, 0.05), z, h=R.uniform(0.26, 0.36), mat=R.choice(['clay', 'clay_red', 'clay', 'clay_grey']), rot=R.uniform(0, 6), n=12)
    for i in range(4):
        x = -1.2 + i * 0.6
        for j in range(R.randint(2, 4)): k.pot(x, 0.45, z + j * 0.045, h=0.09, r=0.13 - j * 0.004, mat='clay_red' if i % 2 else 'clay', kind='bowl', n=10)
    for i in range(5): k.pot(-1.6 + i * 0.75 + R.uniform(-0.1, 0.1), -0.95 + R.uniform(-0.1, 0.1), 0.0, h=R.uniform(0.38, 0.5), mat=R.choice(['clay', 'clay_red']), n=12)
    k.pot(1.85, -0.3, 0.0, h=0.75, r=0.3, mat='clay_grey', kind='jar', n=16); k.pot(-1.85, -0.2, 0.0, h=0.6, r=0.26, mat='clay', kind='jar', n=16)
    for i in range(3): k.pot(1.2 - i * 0.3, -1.45, 0.0, h=0.05, r=0.12, mat='clay', kind='dish', n=10)

def b_stall_cloth(k):
    _stall(k); R = k.R; z = 0.43; cl = ['cloth_white', 'cloth_indigo', 'cloth_madder', 'cloth_yellow', 'cloth_ochre', 'cloth_green']
    for i in range(5):
        x = -1.25 + i * 0.6; h = 0.0
        for j in range(R.randint(3, 6)):
            t = R.uniform(0.035, 0.06); k.box((0.48, 0.36, t), R.choice(cl), M=T((x + R.uniform(-0.02, 0.02), 0.05, z + h + t / 2), (0, 0, R.uniform(-0.06, 0.06)))); h += t
    for i in range(6):
        k.tube([(-1.35 + i * 0.5, 0.55, z + 0.07), (-1.35 + i * 0.5 + 0.0, 0.55 - 0.001, z + 0.07)], 0.07, cl[i % len(cl)], n=10)
        k.pole((-1.6 + i * 0.5, 0.55, z + 0.075), (-1.1 + i * 0.5, 0.55, z + 0.075), 0.07, cl[(i + 2) % len(cl)], n=10, segs=1)
    for i, m in enumerate(('cloth_madder', 'cloth_indigo', 'cloth_yellow')):
        k.cloth_drape(-1.3 + i * 0.85, -0.65 + i * 0.85, 1.95, m, drop=0.75, y=-1.2)
    for i in range(3): k.ellip((0.3, 0.24, 0.2), 'jute', M=T((-1.4 + i * 0.6, -0.85, 0.2)), nu=10, nv=6, noise=0.1, flatbot=True)

def b_stall_vegetables(k):
    _stall(k); R = k.R; z = 0.43
    fills = ['greens', 'brinjal', 'gourd', 'onion', 'lentil', 'rice', 'grain', 'greens']
    for i in range(5): k.basket(-1.3 + i * 0.62, -0.02, z, r=0.25, h=0.14, fill=fills[i], flare=1.3, n=12)
    for i in range(4): k.basket(-1.0 + i * 0.66, 0.5, z, r=0.2, h=0.1, fill=fills[i + 3], flare=1.3, n=12)
    for i in range(7):
        a = R.uniform(0, 6); k.ellip((0.16, 0.07, 0.07), 'gourd', M=T((-1.4 + i * 0.12, -1.0 + R.uniform(-0.1, 0.1), 0.065), (0, 0, a)), nu=10, nv=6)
    for i in range(10):
        k.ellip((0.05, 0.035, 0.035), 'brinjal', M=T((0.6 + R.uniform(-0.25, 0.25), -0.95 + R.uniform(-0.15, 0.15), 0.035), (0, 0, R.uniform(0, 6))), nu=7, nv=4)
    k.basket(1.3, -0.95, 0.0, r=0.3, h=0.3, fill='greens'); k.basket(-0.4, -1.0, 0.0, r=0.28, h=0.26, fill='onion')
    k.ellip((0.4, 0.3, 0.03), 'leaf', M=T((0.0, -1.35, 0.0)), nu=10, nv=3, noise=0.3, half=True)

def b_stall_metalware(k):
    _stall(k); R = k.R; z = 0.43
    for i in range(7): k.pot(-1.35 + i * 0.45, 0.0, z, h=R.uniform(0.16, 0.24), r=R.uniform(0.07, 0.1), mat=R.choice(['copper', 'bronze']), kind='lota', rot=R.uniform(0, 6), n=10)
    for i in range(4):
        for j in range(R.randint(3, 6)): k.pot(-1.1 + i * 0.7, 0.5, z + j * 0.012, h=0.02, r=0.16, mat='bronze' if i % 2 else 'copper', kind='dish', n=12)
    for i in range(3): k.pot(-0.9 + i * 0.9, -0.95, 0.0, h=0.35, r=0.2, mat=R.choice(['copper', 'bronze']), kind='matka', n=14)
    for i in range(5):
        x = -1.2 + i * 0.6; k.tube([(x, -1.2, 1.95), (x, -1.2, 1.7)], 0.006, 'rope', n=4); k.pot(x, -1.2, 1.55, h=0.15, r=0.07, mat='copper', kind='lota', n=10)
    k.box((0.3, 0.3, 0.1), 'stone_dark', M=T((1.5, -0.6, 0.05)))                        # anvil stone and a little stool for repairs
    k.pole((1.35, -0.6, 0.1), (1.62, -0.75, 0.12), 0.02, 'wood_dark', n=5, segs=1)

def b_archery_target(k):
    k.lathe([(0.0, -0.15), (0.6, -0.15), (0.64, -0.08), (0.64, 0.08), (0.6, 0.15), (0.0, 0.15)], 'straw', n=20, M=T((0, 0, 1.05), (math.pi / 2, 0, 0)), cap0=False, wob=0.04)
    k.lathe([(0.0, 0.0), (0.58, 0.0)], 'target', n=20, M=T((0, -0.155, 1.05), (math.pi / 2, 0, 0)), cap0=False)
    for a in (-0.5, 0.5): k.pole((math.sin(a) * 0.8, 0.25, 0.0), (0.0, 0.1, 1.7), 0.04, 'wood_pole', n=6)
    k.pole((0.0, 0.95, 0.0), (0.0, 0.12, 1.7), 0.04, 'wood_pole', n=6)
    k.tube([(0.65 * math.cos(a), -0.02, 1.05 + 0.65 * math.sin(a)) for a in [6.283 * j / 16 for j in range(16)]], 0.02, 'rope', n=4, closed=True)
    for (x, z, a) in ((0.1, 1.15, 0.1), (-0.18, 0.95, -0.2), (0.25, 0.8, 0.05)):
        k.pole((x, -0.15, z), (x + math.sin(a) * 0.1, -0.75, z + 0.05), 0.006, 'wood_pole', n=4, segs=1)
        k.box((0.004, 0.07, 0.03), 'flower_white', M=T((x + math.sin(a) * 0.09, -0.7, z + 0.05)))

def b_weapon_rack(k):
    for x in (-1.0, 1.0): k.pole((x, 0.0, -0.05), (x, 0.0, 1.7), 0.06, 'wood', n=7)
    for z in (0.3, 1.45): k.box((2.2, 0.08, 0.08), 'wood', M=T((0, 0.0, z)))
    R = k.R
    for i in range(6):
        x = -0.8 + i * 0.32; top = 2.1 + R.uniform(-0.1, 0.1)
        k.pole((x, 0.08, 0.02), (x, -0.05, top), 0.017, 'wood_dark' if i % 2 else 'wood', n=5)
        if i % 2 == 0: k.lathe([(0.0, 0.0), (0.025, 0.02), (0.02, 0.2), (0.0, 0.25)], 'bronze', n=5, M=T((x, -0.05 - 0.0 * top, top - 0.01), (-0.06, 0, 0)), cap0=False)
    for i, x in enumerate((0.55, 0.75)):
        k.tube([(x + 0.12 * math.sin(math.pi * t) * (1 if i else -1) * 0.8, -0.18, 0.05 + 1.55 * t) for t in [j / 10 for j in range(11)]], 0.013, 'wood_dark', n=5)
    k.lathe([(0.0, 0.0), (0.33, 0.0), (0.35, 0.03), (0.3, 0.06), (0.0, 0.08)], 'hide', n=16, M=T((-0.55, -0.22, 0.38), (math.pi / 2 - 0.25, 0, 0)), cap0=False)
    k.ellip((0.05, 0.05, 0.04), 'bronze', M=T((-0.55, -0.31, 0.42)), nu=8, nv=4)

BUILD = {pid: globals()['b_' + pid] for pid in SPEC}

# ================================================================ Blender: mesh, bake, LOD, export
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 8; sc.cycles.use_denoising = False
    return sc

def kit_object(k, name):
    me = bpy.data.meshes.new(name); me.from_pydata(k.V, [], [f[0] for f in k.F]); me.update()
    mats = sorted(set(f[1] for f in k.F)); mi = {m: i for i, m in enumerate(mats)}
    for m in mats: me.materials.append(make_mat(m))
    me.polygons.foreach_set('material_index', [mi[f[1]] for f in k.F]); me.polygons.foreach_set('use_smooth', [bool(f[2]) for f in k.F])
    uv = me.uv_layers.new(name='proc'); flat = [c for f in k.F for uvc in f[3] for c in uvc]; uv.data.foreach_set('uv', flat)
    a = me.attributes.new('prand', 'FLOAT', 'FACE'); a.data.foreach_set('value', [f[4] for f in k.F])
    me.validate(clean_customdata=False); me.update()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

def tris(ob):
    ob.data.calc_loop_triangles(); return len(ob.data.loop_triangles)

def _select(obs, active=None):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or obs[0]

def unwrap(ob, margin=0.004, angle=60):
    me = ob.data; uv = me.uv_layers.new(name='UVMap'); me.uv_layers.active = uv
    _select([ob]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.0, correct_aspect=True, scale_to_bounds=False)
    try: bpy.ops.uv.pack_islands(rotate=True, margin=margin)
    except Exception as e: print('  pack', e)
    bpy.ops.object.mode_set(mode='OBJECT')

def _img(name, res, non_color, fill=None):
    im = bpy.data.images.new(name, res, res, alpha=False, float_buffer=False)
    if non_color: im.colorspace_settings.name = 'Non-Color'
    if fill is not None: im.generated_color = (*fill, 1.0)
    return im

def bake_maps(ob, res, samples=8, ground=True):
    """Bakes the procedural materials of ob into images: colour, normal, roughness, metal, ambient occlusion."""
    import numpy as np
    sc = bpy.context.scene; sc.cycles.samples = 4; sc.render.bake.margin = 12; sc.render.bake.use_clear = True
    gp = None
    if ground:                                                                       # a ground for the contact shadow (AO)
        bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, -0.002)); gp = bpy.context.object
    out = {}
    for key, btype, nc in (('col', 'DIFFUSE', False), ('nrm', 'NORMAL', True), ('rgh', 'ROUGHNESS', True), ('ao', 'AO', True), ('met', 'EMIT', True)):
        im = _img(ob.name + '_' + key, res, nc, fill=(0.5, 0.5, 1.0) if key == 'nrm' else None); out[key] = im
        saved = []
        for m in ob.data.materials:
            nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.name = '_bake'; nt.nodes.active = t; t.select = True
            if key == 'met':
                o = [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]; link = o.inputs['Surface'].links[0]; saved.append((nt, link.from_socket, o))
                e = nt.nodes.new('ShaderNodeEmission'); e.name = '_emit'; v = float(m.get('metal', 0.0)); e.inputs['Color'].default_value = (v, v, v, 1); nt.links.new(e.outputs[0], o.inputs['Surface'])
        _select([ob]); kw = dict(type=btype, margin=12, use_clear=False)
        if btype == 'DIFFUSE': kw['pass_filter'] = {'COLOR'}
        if btype == 'NORMAL': kw['normal_space'] = 'TANGENT'
        sc.cycles.samples = 12 if btype == 'AO' else 4
        bpy.ops.object.bake(**kw)
        for m in ob.data.materials:
            nt = m.node_tree; nt.nodes.remove(nt.nodes['_bake'])
            if '_emit' in nt.nodes: nt.nodes.remove(nt.nodes['_emit'])
        for nt, src, o in saved: nt.links.new(src, o.inputs['Surface'])
    if gp: bpy.data.objects.remove(gp, do_unlink=True)
    px = lambda im: np.array(im.pixels[:], dtype=np.float32).reshape(res, res, 4)
    col, ao, rgh, met = px(out['col']), px(out['ao']), px(out['rgh']), px(out['met'])
    a = np.clip(ao[..., :1] * 1.15, 0, 1); col[..., :3] *= (0.42 + 0.58 * a)              # contact shadow and crevices into the colour
    out['col'].pixels.foreach_set(col.ravel())
    orm = np.ones_like(col); orm[..., 0] = a[..., 0]; orm[..., 1] = rgh[..., 0]; orm[..., 2] = met[..., 0]
    im = _img(ob.name + '_orm', res, True); im.pixels.foreach_set(orm.ravel()); out['orm'] = im
    return out

def game_material(name, maps):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']; L = nt.links
    c = nt.nodes.new('ShaderNodeTexImage'); c.image = maps['col']; L.new(c.outputs['Color'], pr.inputs['Base Color'])
    o = nt.nodes.new('ShaderNodeTexImage'); o.image = maps['orm']; sp = nt.nodes.new('ShaderNodeSeparateColor'); L.new(o.outputs['Color'], sp.inputs[0])
    L.new(sp.outputs[1], pr.inputs['Roughness']); L.new(sp.outputs[2], pr.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeTexImage'); nm.image = maps['nrm']; nn = nt.nodes.new('ShaderNodeNormalMap'); L.new(nm.outputs['Color'], nn.inputs['Color']); L.new(nn.outputs[0], pr.inputs['Normal'])
    return m

def finish_lods(ob, pid, mat, lod1):
    """ob -> '<pid>_LOD0' with the game material, and a decimated copy '<pid>_LOD1'."""
    me = ob.data
    for uvl in [u for u in me.uv_layers if u.name != 'UVMap']: me.uv_layers.remove(uvl)
    if 'prand' in me.attributes: me.attributes.remove(me.attributes['prand'])
    me.materials.clear(); me.materials.append(mat); me.polygons.foreach_set('material_index', [0] * len(me.polygons))
    ob.name = pid + '_LOD0'; me.name = pid + '_LOD0'
    l1 = ob.copy(); l1.data = me.copy(); l1.name = pid + '_LOD1'; l1.data.name = pid + '_LOD1'; bpy.context.scene.collection.objects.link(l1)
    d = l1.modifiers.new('dec', 'DECIMATE'); d.ratio = lod1; d.use_collapse_triangulate = True
    _select([l1]); bpy.ops.object.modifier_apply(modifier='dec')
    return ob, l1

def glb_set_extras(path, extras):
    """Extras into the first scene of a .glb (three.js GLTFLoader: gltf.scene.userData)."""
    import struct
    b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + n]); rest = b[20 + n:]
    sc = J.setdefault('scenes', [{}])[J.get('scene', 0)]; sc.setdefault('extras', {}).update(extras)
    js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest)

def export(pid, objs, path):
    _select(objs); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG',
                                              export_jpeg_quality=88, export_animations=False, export_extras=True, export_yup=True)

def build_prop(pid):
    t0 = time.time(); sp = SPEC[pid]; reset()
    k = Kit(seed=hash(pid) % 100000 if False else sum(map(ord, pid)) * 7919); BUILD[pid](k)
    ob = kit_object(k, pid)
    unwrap(ob); maps = bake_maps(ob, sp['tex'])
    mat = game_material('M_' + pid, maps)
    l0, l1 = finish_lods(ob, pid, mat, sp['lod1'])
    root = bpy.data.objects.new(pid, None); bpy.context.scene.collection.objects.link(root)
    for o in (l0, l1): o.parent = root
    socks = []
    for nm, p in k.sockets.items():
        e = bpy.data.objects.new(nm, None); e.location = p; e.empty_display_size = 0.1; bpy.context.scene.collection.objects.link(e); e.parent = root; socks.append(e)
    xs = [v.co for v in l0.data.vertices]
    lo = [min(c[i] for c in xs) for i in range(3)]; hi = [max(c[i] for c in xs) for i in range(3)]
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, pid + '.glb')
    n0, n1 = tris(l0), tris(l1)
    entry = dict(id=pid, kind=sp['kind'], file='pipeline/out/props/%s.glb' % pid, zones=sp['zones'], blocks=sp['blocks'], note=sp.get('note', ''),
                 size_m=[round(hi[0] - lo[0], 2), round(hi[1] - lo[1], 2), round(hi[2] - max(lo[2], 0.0), 2)],
                 footprint_m=[round(hi[0] - lo[0], 2), round(hi[1] - lo[1], 2)], bounds_m=[[round(v, 3) for v in lo], [round(v, 3) for v in hi]],
                 radius_m=round(max(math.hypot(c[0], c[1]) for c in xs), 2), lod_tris=[n0, n1], lod1_from_m=lod_distance(hi, lo), texture_px=sp['tex'],
                 sockets={nm: [round(p[0], 3), round(p[1], 3), round(p[2], 3)] for nm, p in k.sockets.items()})
    export(pid, [root, l0, l1] + socks, path)
    entry['bytes'] = os.path.getsize(path)
    glb_set_extras(path, {'rathayuga_prop': entry})
    print('prop %-18s LOD0 %5d  LOD1 %5d tris  %4d px  %5.0f KB  %.1f s' % (pid, n0, n1, sp['tex'], entry['bytes'] / 1024, time.time() - t0), flush=True)
    return entry

def lod_distance(hi, lo):
    """Suggested distance (m) at which LOD1 takes over: bigger things keep detail further away."""
    size = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])
    return round(max(8.0, min(40.0, size * 9.0)), 1)

def main(ids):
    cat_path = os.path.join(OUT, 'catalogue.json'); cat = {}
    if os.path.exists(cat_path):
        try: cat = {e['id']: e for e in json.load(open(cat_path)).get('props', [])}
        except Exception: cat = {}
    for pid in ids: cat[pid] = build_prop(pid)
    os.makedirs(OUT, exist_ok=True)
    json.dump(dict(about='Street-life props made by pipeline/props.py (procedural, baked). Front of each prop towards local -Y (glTF +Z); '
                         'root at the ground under the middle; nodes <id>_LOD0 and <id>_LOD1.',
                   axes='Blender z up, front -Y; glTF y up, front +Z', props=[cat[k] for k in SPEC if k in cat]), open(cat_path, 'w'), indent=1)
    print('catalogue: %d props -> %s' % (len(cat), cat_path))


# ================================================================ pictures: one shot per prop / animal, then a sheet
def look_setup(w=480, h=400, spp=48, elev=38, az=215):
    """Cycles, a sky and a warm sun like the game's late morning (lib_scene helpers, as city_shot.py uses them)."""
    sys.path.insert(0, ROOT); import lib_scene as LS
    sc = LS.setup_cycles(spp=spp, w=w, h=h); s = LS.sky(elev=elev, rot=math.radians(az), strength=0.32, sun_int=0.0); s.sun_disc = False
    d = bpy.data.lights.new('Sun', 'SUN'); d.energy = 5.0; d.angle = math.radians(2.0); d.color = (1.0, 0.9, 0.78)
    o = bpy.data.objects.new('Sun', d); sc.collection.objects.link(o); el, a = math.radians(elev), math.radians(az)
    o.rotation_euler = mathutils.Vector((math.sin(a) * math.cos(el), math.cos(a) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_euler()
    sc.view_settings.look = 'AgX - Medium High Contrast'
    return sc

def ground_plane(size=200, col=(0.30, 0.24, 0.17)):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0)); g = bpy.context.object; g.name = 'ground'
    m = bpy.data.materials.new('ground'); m.use_nodes = True; nt = m.node_tree; pr = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 3.0; t.inputs['Detail'].default_value = 8
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (col[0] * 0.75, col[1] * 0.75, col[2] * 0.75, 1); r.color_ramp.elements[1].color = (col[0] * 1.15, col[1] * 1.12, col[2] * 1.1, 1)
    nt.links.new(t.outputs['Fac'], r.inputs[0]); nt.links.new(r.outputs[0], pr.inputs['Base Color']); pr.inputs['Roughness'].default_value = 0.95
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 0.3; t2 = nt.nodes.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value = 60
    nt.links.new(t2.outputs['Fac'], b.inputs['Height']); nt.links.new(b.outputs[0], pr.inputs['Normal']); g.data.materials.append(m)
    return g

def import_glb(path):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.data.objects if o not in before]

def clip_action(name, actions=None):
    """The imported action of a clip: the glTF importer names it '<clip>_<armature>' (clip names have no '_')."""
    for a in (actions if actions is not None else bpy.data.actions):
        if a.name.split('.')[0].split('_')[0] == name: return a
    return None

def shot_glb(path, out, w=480, h=400, spp=48, lod='LOD0', frame=None, action=None):
    """One 3/4 picture of a prop or animal .glb (only its LOD0), framed to its size."""
    reset(); sc = look_setup(w, h, spp); ground_plane()
    obs = import_glb(path)
    for o in obs:
        if o.type == 'MESH' and not o.name.endswith(lod): o.hide_render = True
    arm = [o for o in obs if o.type == 'ARMATURE']
    if arm and action:
        a = clip_action(action)
        if a: arm[0].animation_data_create(); arm[0].animation_data.action = a; sc.frame_set(int(frame or 0))
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ mathutils.Vector(c) for o in obs if o.type == 'MESH' and not o.hide_render for c in o.bound_box]
    lo = mathutils.Vector([min(p[i] for p in pts) for i in range(3)]); hi = mathutils.Vector([max(p[i] for p in pts) for i in range(3)])
    c = (lo + hi) / 2; r = max((hi - lo).length / 2, 0.15)
    d = mathutils.Vector((-0.55, -1.0, 0.42)).normalized()
    sys.path.insert(0, ROOT); import lib_scene as LS
    cam = LS.camera(tuple(c + d * r * 2.9), tuple(c), lens=50); cam.data.clip_end = 500
    sc.render.filepath = out; bpy.ops.render.render(write_still=True)

def sheet(items, out, cols=6, cell=(480, 400), title=''):
    """items: [(picture, label, small text)] -> one contact sheet picture."""
    from PIL import Image, ImageDraw, ImageFont
    rows = (len(items) + cols - 1) // cols; W, H = cell; top = 60 if title else 0
    S = Image.new('RGB', (cols * W, rows * H + top), (24, 22, 20)); D = ImageDraw.Draw(S)
    fnt = lambda s: ImageFont.truetype('/usr/share/fonts/truetype/crosextra/Carlito-Bold.ttf', s)
    if title: D.text((16, 14), title, fill=(235, 225, 205), font=fnt(30))
    for i, (pic, lab, small) in enumerate(items):
        x, y = (i % cols) * W, (i // cols) * H + top
        if os.path.exists(pic): S.paste(Image.open(pic).resize((W, H)), (x, y))
        D.rectangle([x, y + H - 46, x + W, y + H], fill=(20, 18, 16)); D.text((x + 10, y + H - 44), lab, fill=(245, 235, 210), font=fnt(22))
        D.text((x + 10, y + H - 20), small, fill=(190, 180, 160), font=fnt(16))
    S.save(out, quality=90)

def render_sheet(out, spp=32, tmp=None):
    """All props and animals, one picture each (animals in a walk), on one labelled sheet."""
    import animals as AN
    tmp = tmp or os.path.join(OUT, '_shots'); os.makedirs(tmp, exist_ok=True); items = []
    cp = json.load(open(os.path.join(OUT, 'catalogue.json')))['props']
    ap = os.path.join(AN.OUT, 'catalogue.json'); ca = json.load(open(ap))['animals'] if os.path.exists(ap) else []
    for e in cp + ca:
        pic = os.path.join(tmp, e['id'] + '.jpg'); glb = os.path.join(REPO, e['file'])
        shot_glb(glb, pic, spp=spp, action='walk' if 'clips' in e else None, frame=7)
        items.append((pic, e['id'], '%d / %d tris   %.1f x %.1f m%s' % (e['lod_tris'][0], e['lod_tris'][1], e['footprint_m'][0], e['footprint_m'][1],
                                                                       ('   clips: ' + ', '.join(e['clips'])) if 'clips' in e else '')))
    sheet(items, out, cols=6, title='RATHAYUGA street life: %d props and %d animals (LOD0 / LOD1 triangles, footprint)' % (len(cp), len(ca)))

# ================================================================ a dressed street, as the world builder would place it
def _instances(src_objs, name):
    """Copies (sharing mesh data) of the mesh objects of an imported prop."""
    out = []
    for o in src_objs:
        c = o.copy(); c.parent = None; c.matrix_world = o.matrix_world.copy(); bpy.context.scene.collection.objects.link(c); out.append(c)
    return out

def scene_street(sid, views, radius=150.0, spp=64, w=1600, h=900, people=True, elev=24.0, az=118.0):
    """Builds the houses of settlement sid round the first camera (city.py, as tile_build does), places the props and
    animals of life_plan.plan() and a few townsfolk, and renders each view: [(out.jpg, (cam x, y, z) world m, (target))]."""
    import tile_build as TB, life_plan as LP, city, real as RL, lib_scene as LS
    import animals as AN
    reset(); sc = bpy.context.scene
    W = TB.load_world(); RVW = TB.rivers(W); s = [x for x in TB.all_settlements(W) if x['id'] == sid][0]
    items = TB.settlement_plan(s, RVW); place = LP.plan(s, items=items, RV=RVW, roads=TB.roads(W), world=W)
    OX, OY = round(views[0][1][0]), round(views[0][1][1]); loc = lambda p: (p[0] - OX, p[1] - OY)
    near = lambda p, r=radius: math.hypot(p[0] - views[0][1][0], p[1] - views[0][1][1]) < r
    M = city.materials(); RL.upgrade(M); mb = city.MB(); mb.trees = []
    for it in items:
        if not near(TB.anchor(it), radius + 80): continue
        city.R.seed(it[-1]); k = it[0]
        if k == 'wall': city.wall_run(mb, loc(it[1]), loc(it[2]), H=it[3])
        elif k == 'tower': p = loc(it[1]); city.tower(mb, p[0], p[1], it[2], w=it[3], H=it[4], roof='hip')
        elif k == 'gate': p = loc(it[1]); city.gate(mb, p[0], p[1], it[2])
        elif k == 'palace': p = loc(it[1]); city.palace(mb, p[0], p[1])
        elif k == 'lot': b = it[1]; city.lots(mb, b[0] - OX, b[1] - OY, b[2] - OX, b[3] - OY, rich=it[2], dens=0.95, trees=True)
        elif k == 'hut': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], it[3], it[4])
        elif k == 'round_hut': p = loc(it[1]); city.round_hut(mb, p[0], p[1], it[2])
        elif k == 'tree': p = loc(it[1]); mb.trees.append((p[0], p[1], it[2], 0.1, 0.5))
    mb.add('street', [(-900, -900, -0.02), (900, -900, -0.02), (900, 900, -0.02), (-900, 900, -0.02)], [(0, 1, 2, 3)], tint=0.5)
    mb.build(M); RL.plant([t for t in mb.trees if math.hypot(t[0], t[1]) < radius + 120])
    # props and animals
    lib, anim = {}, {}
    def prop_src(pid):
        if pid not in lib:
            obs = import_glb(os.path.join(OUT, pid + '.glb')); ms = {o.name.split('.')[0]: o for o in obs if o.type == 'MESH'}
            for o in obs: o.hide_render = True; o.hide_viewport = True
            lib[pid] = ms
        return lib[pid]
    def animal_src(aid, path):
        if aid not in anim:
            before = set(bpy.data.actions); obs = import_glb(path); acts = {a.name.split('.')[0].split('_')[0]: a for a in bpy.data.actions if a not in before}
            arm = [o for o in obs if o.type == 'ARMATURE'][0]; ms = [o for o in obs if o.type == 'MESH' and any(md.type == 'ARMATURE' for md in o.modifiers)]   # (not the importer's bone-shape sphere)
            for o in obs: o.hide_render = True
            anim[aid] = (arm, ms, acts)
        return anim[aid]
    R = random.Random(5); smoke = []
    def put_animal(src, pos, rot, clip, z=0.0, lod_far=False):
        arm, ms, acts = src; a = arm.copy(); a.data = arm.data; bpy.context.scene.collection.objects.link(a); a.hide_render = False
        a.matrix_world = mathutils.Matrix.Translation((pos[0], pos[1], z)) @ mathutils.Matrix.Rotation(rot, 4, 'Z')
        a.animation_data_clear(); ad = a.animation_data_create(); act = acts.get(clip) or acts.get('idle') or list(acts.values())[0]
        tr = ad.nla_tracks.new(); st = tr.strips.new(act.name, -R.randint(0, int(act.frame_range[1])), act); st.extrapolation = 'HOLD'
        for m in ms:
            if lod_far != m.name.split('.')[0].endswith('LOD1') and any(x.name.split('.')[0].endswith('LOD1') for x in ms): continue
            c = m.copy(); c.parent = a; c.matrix_parent_inverse = mathutils.Matrix.Identity(4); c.matrix_basis = mathutils.Matrix.Identity(4); bpy.context.scene.collection.objects.link(c); c.hide_render = False
            for md in c.modifiers:
                if md.type == 'ARMATURE': md.object = a
    n_p = n_a = 0
    for p in place:
        if not near(p['pos']): continue
        x, y = loc(p['pos']); far = min(math.hypot(x - v[1][0] + OX, y - v[1][1] + OY) for v in views) > 70
        if p['type'] == 'prop':
            ms = prop_src(p['id']); m = ms.get(p['id'] + ('_LOD1' if far else '_LOD0'))
            if m is None: continue
            c = m.copy(); c.parent = None; c.hide_render = False; c.hide_viewport = False; bpy.context.scene.collection.objects.link(c)
            c.matrix_world = mathutils.Matrix.Translation((x, y, 0)) @ mathutils.Matrix.Rotation(p['rot'], 4, 'Z'); n_p += 1
            if p['id'] == 'hearth' and not far: smoke.append((x, y, p['rot']))
            if p['id'] == 'tree_platform':                                       # the game plants a tree at socket_tree (the middle)
                RL.put_tree(x, y, 0.62 * (1.6 + 0.5 * R.random()), R.randrange(4), R.uniform(0, 6.283))
        else:
            path = os.path.join(AN.OUT, p['id'] + '.glb')
            if not os.path.exists(path): continue
            put_animal(animal_src(p['id'], path), (x, y), p['rot'], p.get('clip'), lod_far=far); n_a += 1
    # townsfolk: a few of the built characters, at stalls and walking
    n_c = 0
    if people:
        cdir = os.path.join(ROOT, 'out', 'chars'); folk = [c for c in ('o_bahu', 'o_shona', 'p_sainik', 'vyasa', 'o_bahu', 'o_shona') if os.path.exists(os.path.join(cdir, c, c + '.glb'))]
        spots = [p for p in place if p['zone'] in ('market_street', 'house_front', 'well_square') and p['id'].startswith(('stall_', 'well', 'hearth', 'charpai', 'pot_group', 'grain_drying'))
                 and any(math.hypot(p['pos'][0] - v[1][0], p['pos'][1] - v[1][1]) < 70 for v in views)]
        R.shuffle(spots)
        for k, p in enumerate(spots[:14]):
            if not folk: break
            cid = folk[k % len(folk)]; src = animal_src('char_' + cid, os.path.join(cdir, cid, cid + '.glb'))
            fx, fy = math.sin(p['rot']), -math.cos(p['rot']); d = 2.4 if p['id'].startswith('stall_') else 1.6
            x, y = loc(p['pos']); x += fx * d + R.uniform(-0.8, 0.8); y += fy * d + R.uniform(-0.5, 0.5)
            put_animal(src, (x, y), p['rot'] + math.pi + R.uniform(-0.5, 0.5), R.choice(['idle', 'talk', 'idle'])); n_c += 1
        for k in range(5 * len(views)):                                         # walkers along each view
            if not folk: break
            cid = folk[(k + 3) % len(folk)]; src = animal_src('char_' + cid, os.path.join(cdir, cid, cid + '.glb'))
            v_ = views[k % len(views)]; cx_, cy_ = loc(v_[1]); tx, ty = loc(v_[2]); u = R.uniform(0.1, 0.55); dx, dy = tx - cx_, ty - cy_; L_ = math.hypot(dx, dy) or 1
            w_ = R.uniform(-2.2, 2.2); x, y = cx_ + dx * u - dy / L_ * w_, cy_ + dy * u + dx / L_ * w_
            put_animal(src, (x, y), math.atan2(dx, -dy) + (math.pi if k % 2 else 0) + R.uniform(-0.3, 0.3), 'walk'); n_c += 1
    # hearth smoke (the game uses a particle effect at the fx_smoke socket)
    for (x, y, r) in smoke:
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.25, radius2=1.4, depth=5.0, location=(x, y, 3.0)); o = bpy.context.object
        m = bpy.data.materials.new('smoke'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); outn = nt.nodes.new('ShaderNodeOutputMaterial')
        vs = nt.nodes.new('ShaderNodeVolumePrincipled'); vs.inputs['Color'].default_value = (0.55, 0.55, 0.55, 1); tx_ = nt.nodes.new('ShaderNodeTexNoise'); tx_.inputs['Scale'].default_value = 1.4; tx_.inputs['Detail'].default_value = 6
        tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Object'], tx_.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = 0.45; mr.inputs[2].default_value = 0.75; mr.inputs[4].default_value = 0.9; nt.links.new(tx_.outputs['Fac'], mr.inputs[0])
        sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Generated'], sep.inputs[0]); fade = nt.nodes.new('ShaderNodeMath'); fade.operation = 'SUBTRACT'; fade.inputs[0].default_value = 1.0; nt.links.new(sep.outputs[2], fade.inputs[1])
        mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; nt.links.new(mr.outputs[0], mul.inputs[0]); nt.links.new(fade.outputs[0], mul.inputs[1])
        nt.links.new(mul.outputs[0], vs.inputs['Density']); nt.links.new(vs.outputs[0], outn.inputs['Volume']); o.data.materials.append(m)
    print('scene %s: %d props, %d animals, %d people, %d smoke' % (sid, n_p, n_a, n_c, len(smoke)), flush=True)
    # light: low morning sun, sky picture, thin dusty air (as city_shot.py)
    LS.setup_cycles(spp=spp, w=w, h=h); sky = LS.sky(elev=elev, rot=0, strength=0.35, sun_int=0.0); sky.sun_disc = False
    d = bpy.data.lights.new('Sun', 'SUN'); d.energy = 5.5; d.angle = math.radians(1.5); so = bpy.data.objects.new('Sun', d); sc.collection.objects.link(so)
    el, a = math.radians(elev), math.radians(az); so.rotation_euler = mathutils.Vector((math.sin(a) * math.cos(el), math.cos(a) * math.cos(el), math.sin(el))).to_track_quat('Z', 'Y').to_euler()
    d.use_nodes = True; bb = d.node_tree.nodes.new('ShaderNodeBlackbody'); bb.inputs[0].default_value = 4600; d.node_tree.links.new(bb.outputs[0], d.node_tree.nodes['Emission'].inputs['Color'])
    RL.sky_hdri(az=az, strength=0.55)
    LS.atmosphere(0.0016, 0.5, lo=(-600, -600, -1), hi=(600, 600, 60))
    LS.post(glare=True, vignette=0.25); sc.view_settings.look = 'AgX - Medium High Contrast'; sc.frame_set(12)
    for out, cam, tgt in views:
        c = LS.camera(tuple(loc(cam)) + (cam[2],), tuple(loc(tgt)) + (tgt[2],), lens=30); c.data.clip_end = 2000
        sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('wrote', out, flush=True)

if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('-')]
    if '--sheet' in sys.argv: render_sheet(args[0]); sys.exit(0)
    if '--street' in sys.argv:                                                     # props.py --street <dir>: two views of Hastinapura
        import tile_build as TB, life_plan as LP
        d = args[0] if args else OUT
        scene_street('hastinapura', [(os.path.join(d, 'life_street_market.jpg'), (8972.5, 9224.0, 1.65), (8973.5, 9330.0, 1.9)),
                                     (os.path.join(d, 'life_street_lane.jpg'), (8961.0, 9240.5, 1.65), (8880.0, 9238.5, 1.6))],
                     spp=int(os.environ.get('SPP', '64')), w=int(os.environ.get('W', '1600')), h=int(os.environ.get('H', '900')))
        sys.exit(0)
    bad = [a for a in args if a not in SPEC]
    if bad: raise SystemExit('unknown props: %s' % ', '.join(bad))
    main(args or list(SPEC))
