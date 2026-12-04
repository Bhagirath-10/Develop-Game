"""Builds one 1 km tile of the open world from game/world/regions.json (doc 04, part C3):

    python pipeline/tile_build.py <tile id>          (Blender as a Python module)

Like GTA's streamed map pieces, each tile is made on its own (one GitHub job per tile), but everything that crosses
tile edges is decided from world data, so neighbour tiles fit together:
  * height: one world-wide noise field in world coordinates, hills blended between tile centres, river beds carved
    from features.rivers -> both sides of an edge get the same heights (world_stitch.py checks this)
  * rivers: smooth meandering curves made from the world data alone (world_shape.py), so every tile gets the same
    curve; the water is one ribbon per river cut exactly at the tile edge, with sandy banks, mud and reeds
  * biomes: looked up through a noise-warped position (world_shape.biome_field), so borders wander across tiles and
    blend over a few hundred metres; tree density and fields follow the blend, trees grow in groves and clearings
  * roads: cut into 10 m pieces along the world polylines; a piece belongs to the tile holding its middle
  * settlements: laid out once from the settlement id (walls, gates, blocks, huts); a thing is built by the tile
    holding its anchor point, so a capital spread over 4 tiles is built in 4 jobs without double houses
  * fields, trees, reeds: seeded from the tile id (density from the blended biomes)
Outputs in pipeline/out/world/<id>/:
  <id>_terrain.glb      ground mesh (10 m grid; tile_export.export_terrain): one node 'terrain', one primitive per PBR
                        ground layer 'terrain_<set>' (earth, forest floor, trodden town ground, grass, silt, mud; the
                        first opaque, the others alpha-blended on top with the vertex alpha as weight), shared
                        positions and normals, UVs in world metres / the set's repeat, vertex colour = large-scale
                        colour variation
  <id>_static.glb       what is built on it (tile_export.py): walls, gates, palace, houses, huts, tents, yards, roads,
                        river water (material 'water'), fields, reeds; merged per material (one draw call each, cut
                        at 65,535 corners), per-face UVs in world metres, vertex colours (palette / texture mean, with
                        baked contact shading: dark wall feet, dirt band 0.6 m up, dark undersides), PBR materials
                        that point at the shared textures (base colour, normal, ORM) in ../textures/, quantized
                        positions (KHR_mesh_quantization); node names '<group>_<material>'; faceted meshes carry no
                        normals (the client computes flat ones, as glTF requires); shapes used many times (beam ends,
                        balusters, doors, posts, pots, roofs of one size class ...) stored once and placed by
                        instances (EXT_mesh_gpu_instancing), nodes '<group>_<material>_sharedNNN'
  <id>_collision.glb    simplified colliders: a box per house / hut / cow, convex hulls of wall runs and of the big
                        pieces of gates and palace (gate passages and verandas left open)
  <id>_placements.json  trees, buildings, fields, roads, markers (POIs), reeds ([x, y, size]) with positions, for the
                        game engine; edge heights; the axes and the rotation rule (ROTATION_RULE)
  <id>_map.jpg          top-down picture (1 px ~ 1 m); world_stitch.py joins them into the world map
  <id>_view.jpg         low flying view
  <id>.json             short info line (counts, time)
Shared by all tiles, in pipeline/out/world/textures/ (pbr_lib.py, made once and kept until its VERSION changes):
  <set>_basecolor.jpg|png, <set>_normal.jpg, <set>_orm.jpg   tileable procedural PBR sets (plaster, mud brick, timber,
                        thatch, stone, road, ground ...); PBR_TEXTURES=0 skips making them here
Everything is made from fixed seeds, so building a tile again gives the same result."""
import hashlib, heapq, json, math, os, random, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
sys.path.insert(0, ROOT)
import world_shape as WS
E = os.environ.get

# ================================================================ world data (pure Python; tested in tests/test_world.py)
def load_world(path=None):
    return json.load(open(path or E('WORLD') or os.path.join(REPO, 'game', 'world', 'regions.json'), encoding='utf-8'))

def seed_of(*parts):
    return int(hashlib.md5('|'.join(map(str, parts)).encode()).hexdigest()[:12], 16)

def tile_km(W): return float(W.get('map', {}).get('tile_km', 1.0))

def tile_by_id(W, tid):
    for t in W.get('tiles', []):
        if str(t.get('id')) == tid: return t
    raise SystemExit('unknown tile %r' % tid)

def tile_box(W, t):
    k = tile_km(W); x, y = float(t['x']), float(t['y'])
    return [x * k, y * k, (x + 1) * k, (y + 1) * k]

def region_of(W, t):
    for r in W.get('regions', []):
        if r.get('id') == t.get('region'): return r
    return {}

# biome word -> ground look, trees per km2, hill height (m), share of open land under fields.  Biome names in the data are
# like 'riverine_farmland' or 'siwalik_foothills': the first word of PRIORITY found in the name wins.
BIOMES = {
    'battlefield': dict(ground='dry', trees=4, hills=2, fields=0.0),
    'city': dict(ground='plain', trees=40, hills=2, fields=0.1),
    'foothills': dict(ground='forest', trees=1500, hills=140, fields=0.05),
    'mountain': dict(ground='rock', trees=200, hills=420, fields=0.0),
    'hills': dict(ground='forest', trees=1200, hills=90, fields=0.05),
    'ravines': dict(ground='dry', trees=60, hills=25, fields=0.05),
    'jungle': dict(ground='forest', trees=3500, hills=10, fields=0.0),
    'forest': dict(ground='forest', trees=3200, hills=8, fields=0.0),
    'terai': dict(ground='plain', trees=180, hills=2, fields=0.1),
    'grassland': dict(ground='dry', trees=15, hills=3, fields=0.1),
    'scrub': dict(ground='dry', trees=40, hills=10, fields=0.05),
    'thar': dict(ground='sand', trees=5, hills=14, fields=0.0),
    'desert': dict(ground='sand', trees=5, hills=14, fields=0.0),
    'upland': dict(ground='dry', trees=60, hills=40, fields=0.15),
    'coast': dict(ground='sand', trees=40, hills=6, fields=0.1),
    'wetland': dict(ground='plain', trees=70, hills=1, fields=0.1),
    'farmland': dict(ground='plain', trees=45, hills=3, fields=0.6),
    'doab': dict(ground='plain', trees=50, hills=3, fields=0.55),
    'riverine': dict(ground='plain', trees=90, hills=2, fields=0.3),
    'dry': dict(ground='dry', trees=25, hills=8, fields=0.05),
    'plain': dict(ground='plain', trees=60, hills=4, fields=0.35),
}
PRIORITY = list(BIOMES)

def biome_key(name):
    words = str(name or 'plain').lower().replace('-', '_').split('_')
    for k in PRIORITY:
        if k in words: return k
    for k in PRIORITY:
        if k in str(name).lower(): return k
    return 'plain'

def biome_of(t, r=None): return biome_key(t.get('biome') or (r or {}).get('biome'))

def amp_grid(W):
    return {(int(t['x']), int(t['y'])): float(t.get('hills_m', BIOMES[biome_of(t)]['hills'])) for t in W.get('tiles', []) if 'x' in t}

_RIVERS = {}
def rivers(W):
    """[(id, [(x_km, y_km), ...], [water width m at each point])] (world_shape.river_lines): smooth meandering
    curves about every 20 m; width grows smoothly from source to mouth (width_m: [w0, w1] or one number)."""
    key = id(W)
    if key not in _RIVERS or _RIVERS[key][0] is not W: _RIVERS[key] = (W, WS.river_lines(W))
    return _RIVERS[key][1]

def roads(W):
    """[(id, [(x_km, y_km), ...], width m, class)]; a road that runs into a walled town is led to its nearest gate."""
    width = {'kings_road': 9.0, 'pilgrim_path': 4.0, 'village_track': 3.5}
    towns = [s for s in all_settlements(W) if str(s.get('kind')) in WALLED]; RV = rivers(W)
    return [(rd.get('id'), through_gates([tuple(map(float, p[:2])) for p in rd['points']], towns, RV=RV), width.get(rd.get('cls'), 5.0), rd.get('cls'))
            for rd in (W.get('features', {}) or {}).get('roads', []) if len(rd.get('points', [])) >= 2]

GATE_APPROACH_M = 60.0       # a road comes to a gate through a point this far in front of it
GATE_DRY_M = 8.0             # a gate, the ground just inside it and its approach keep this far from river water

def wet_m(x, y, pad, RV):
    """True if world point (x, y) metres is within pad metres of river water (RV: rivers or near_lines of them)."""
    if not RV: return False
    d, w = river_at(x / 1000.0, y / 1000.0, RV); return d * 1000.0 < w / 2 + pad

def gate_slots(s, RV=()):
    """Where the gate of each side of a walled settlement goes: [(k, slot i, n slots, (x_m, y_m, rot)) or (k, None, n,
    None)].  A side is cut into n slots of about 60 m (as settlement_plan builds its walls); the gate takes the middle
    slot, or else the nearest slot to it (not a corner one) where the gatehouse, the street just inside and the road's
    approach in front are all dry.  So a gate never stands in a river and its road never ends in one; a side with no
    dry slot gets no gate (the wall runs on).  Gates are never placed in water, whatever the river data says."""
    cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; half = settlement_radius_m(s) * 0.82; out = []
    corners = [(cx - half, cy - half), (cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half)]
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]; n = max(1, int(math.dist(a, b) / 60.0)); rot = math.atan2(b[1] - a[1], b[0] - a[0])
        fx, fy = forward(rot); got = (k, None, n, None)
        for i in sorted(range(1, n - 1) if n >= 3 else range(n), key=lambda i: (abs(i - n // 2), i)):
            gx, gy = a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n
            if (wet_m(gx, gy, GATE_HALF_M + GATE_DRY_M, RV) or wet_m(gx - fx * 20.0, gy - fy * 20.0, GATE_DRY_M, RV)
                    or wet_m(gx + fx * GATE_APPROACH_M, gy + fy * GATE_APPROACH_M, GATE_DRY_M, RV)): continue
            got = (k, i, n, (gx, gy, rot)); break
        out.append(got)
    return out

def gates_of(s, RV=()):
    """Gates of a walled settlement: [(x_m, y_m, rot)], at most one in each side (the same as settlement_plan builds
    with the same rivers); the outside of a gate is forward(rot) = (sin rot, -cos rot)."""
    return [g for _, _, _, g in gate_slots(s, RV) if g]

def through_gates(pts, towns, approach_m=GATE_APPROACH_M, RV=()):
    """The road polyline pts (km) changed so that where it crosses a town wall it does so at the nearest gate: it runs
    to a point in front of the gate, through the gate and along the streets to the town's hub (street_net: the palace
    forecourt or the middle of the main street), and leaves the same way."""
    for s in towns:
        cx, cy = s['pos_km']; h = settlement_radius_m(s) * 0.82 / 1000.0; sq = (cx - h, cy - h, cx + h, cy + h)
        ins = [inside(p, sq) for p in pts]
        if not any(ins) and not any(clip_t(a, b, sq) for a, b in zip(pts, pts[1:])): continue
        net = town_net(s, RV); hub = (net['hub'][0] / 1000.0, net['hub'][1] / 1000.0)    # inside: along the streets to the hub
        G = [((gx / 1000.0, gy / 1000.0), (gx / 1000.0 + math.sin(a) * approach_m / 1000.0, gy / 1000.0 - math.cos(a) * approach_m / 1000.0),
              [(x / 1000.0, y / 1000.0) for x, y in net['routes'][(gx, gy, a)][1:]]) for gx, gy, a in gates_of(s, RV)]
        if not G: continue
        def gate_near(q): return min(G, key=lambda g: math.dist(g[0], q))
        def around(a, b):                                                      # a corner waypoint if a-b would cut the town
            if not clip_t(a, b, sq): return []
            m = h + approach_m / 1000.0; mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            return [min(((cx + sx * m, cy + sy * m) for sx in (-1, 1) for sy in (-1, 1)), key=lambda c: math.dist(c, mid))]
        first = next((i for i, a in enumerate(pts) if ins[i] or (i + 1 < len(pts) and clip_t(a, pts[i + 1], sq))), None)
        last = max(i for i in range(len(pts)) if ins[i] or (i > 0 and clip_t(pts[i - 1], pts[i], sq)))
        new = []
        if not ins[first]:                                                     # comes in from outside
            ct = clip_t(pts[first], pts[first + 1], sq); a, b = pts[first], pts[first + 1]
            g = gate_near((a[0] + (b[0] - a[0]) * ct[0], a[1] + (b[1] - a[1]) * ct[0]))
            new = pts[:first + 1] + around(pts[first], g[1]) + [g[1], g[0]] + g[2]
        else: new = pts[:first] + [hub] if first else [hub]
        if not ins[last]:                                                      # goes out again
            ct = clip_t(pts[last - 1], pts[last], sq); a, b = pts[last - 1], pts[last]
            g = gate_near((a[0] + (b[0] - a[0]) * ct[1], a[1] + (b[1] - a[1]) * ct[1]))
            new += g[2][-2::-1] + [g[0], g[1]] + around(g[1], pts[last]) + pts[last:]
        elif last + 1 < len(pts): new += pts[last + 1:]
        pts = [p for k, p in enumerate(new) if k == 0 or math.dist(p, new[k - 1]) > 1e-9]
    return pts

def seg_dist_t(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy), t

def seg_dist(px, py, ax, ay, bx, by): return seg_dist_t(px, py, ax, ay, bx, by)[0]

def near_lines(lines, box, pad_km):
    """Only the lines with a segment near the box (keeps the per-point distance tests cheap)."""
    x0, y0, x1, y1 = box; out = []
    for ln in lines:
        pts = ln[1]
        if any(min(a[0], b[0]) - pad_km < x1 and max(a[0], b[0]) + pad_km > x0 and min(a[1], b[1]) - pad_km < y1 and max(a[1], b[1]) + pad_km > y0
               for a, b in zip(pts, pts[1:])): out.append(ln)
    return WS.RiverSet(out, lines.infos) if isinstance(lines, WS.RiverSet) else out

def river_at(x, y, RV):
    """(distance to the nearest river centre line in km, the river's water width in m there)."""
    if isinstance(RV, WS.RiverSet): return RV.nearest(x, y)
    best = (1e9, 0.0)
    for rid, pts, ws, *_ in RV:
        for i in range(len(pts) - 1):
            d, t = seg_dist_t(x, y, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])
            if d < best[0]: best = (d, ws[i] + (ws[i + 1] - ws[i]) * t)
    return best

def road_dist_m(x, y, RD):
    return min((seg_dist(x, y, a[0], a[1], b[0], b[1]) * 1000 for _, pts, _, _ in RD for a, b in zip(pts, pts[1:])), default=1e9)

def pieces(pts, step_km=0.01):
    """Cuts a polyline into pieces about 10 m long: [((xa, ya), (xb, yb))] in km, the same for every tile."""
    out = []
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b); n = max(1, int(math.ceil(L / step_km)))
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            out.append(((a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)))
    return out

def clip_t(a, b, box):
    """Part [t0, t1] of the segment a-b (km) inside the box (Liang-Barsky), or None.  Both neighbour tiles get the same
    cut point on their shared edge, so strips cut there meet exactly."""
    t0, t1 = 0.0, 1.0; dx, dy = b[0] - a[0], b[1] - a[1]
    for p_, q_ in ((-dx, a[0] - box[0]), (dx, box[2] - a[0]), (-dy, a[1] - box[1]), (dy, box[3] - a[1])):
        if p_ == 0:
            if q_ < 0: return None
        else:
            r = q_ / p_
            if p_ < 0: t0 = max(t0, r)
            else: t1 = min(t1, r)
    return (t0, t1) if t1 - t0 > 1e-9 else None

def inside(p, box): return box[0] <= p[0] < box[2] and box[1] <= p[1] < box[3]

WALLED = ('capital', 'town', 'fort', 'hill_fort', 'city')
CAMPS = ('camp', 'herders_camp', 'war_camp')
def settlement_radius_m(s):
    sz = s.get('size')
    if isinstance(sz, (int, float)) and sz > 0: return float(sz) * 500.0              # size = across, in km
    return {'hamlet': 60, 'village': 130, 'town': 260, 'capital': 520, 'ashrama': 50, 'camp': 150, 'fort': 120}.get(str(s.get('kind')), 120)

def all_settlements(W):
    return [s for r in W.get('regions', []) for s in r.get('settlements', []) or [] if s.get('pos_km')]

CLEAR_M = {'school_of_arms': 90.0}          # POIs that need open ground for a hand-made set piece (doc 14 B4.2 P3)
_CLEAR = {}
def clear_spots(W=None):
    """[(x_m, y_m, r_m)]: ground kept free of houses (POIs with clear_radius_m, or listed in CLEAR_M)."""
    W = W or load_world(); key = id(W)
    if key not in _CLEAR:
        spots = [(p['pos_km'][0] * 1000.0, p['pos_km'][1] * 1000.0, float(p.get('clear_radius_m', CLEAR_M.get(p.get('id'), 0))))
                 for r in W.get('regions', []) for p in r.get('poi', []) or [] if p.get('pos_km') and (p.get('clear_radius_m') or p.get('id') in CLEAR_M)]
        _CLEAR[key] = (W, spots + location_clear_spots(W))
    return _CLEAR[key][1]

def location_clear_spots(W, path=None):
    """[(x_m, y_m, r_m)] for game/world/locations.json places with clear_radius_m, at their POI plus offset_m."""
    path = path or os.path.join(REPO, 'game', 'world', 'locations.json')
    if not os.path.exists(path): return []
    poi = {p['id']: p['pos_km'] for r in W.get('regions', []) for p in r.get('poi', []) or [] if p.get('id') and p.get('pos_km')}
    out = []
    for l in json.load(open(path, encoding='utf-8')).get('locations', []):
        at = (l.get('at') or {}).get('poi')
        if l.get('clear_radius_m') and at in poi:
            off = l.get('offset_m') or [0, 0]
            out.append((poi[at][0] * 1000.0 + off[0], poi[at][1] * 1000.0 + off[1], float(l['clear_radius_m'])))
    return out

# city.py sizes the town walls need (copied: this file runs without Blender; tests/test_world.py checks they match)
GATE_HALF_M = 11.25          # city.gate_half_width(): half the gatehouse width along the wall, at the ground
GATE_TUCK_M = 1.0            # city.GATE_TUCK: a wall beside a gate ends this far inside the gate tower
WALL_BASE_M = 13.0           # city.WALL_BASE: rampart width at the ground; walls run on this far past a corner

# the street grid of a walled town (settlement_plan): blocks of about 55 m between 9 m streets, laid out from the streets
# that run in from the four gates (so every gate opens onto a street) and, but in a fort, a main north-south street of
# AVENUE_M (the bazaar: shops face it from narrow blocks of shop-houses either side)
STREET_M = 9.0               # a street between two blocks
AVENUE_M = 28.0              # the main street
BLOCK_PITCH_M = 64.0         # block + street
MIN_BLOCK_M = 12.0           # narrower strips are left open
WALL_IN_M = 15.0             # blocks keep this far in from the wall line (a lane runs inside the rampart)
GATE_PLAZA_M = 70.0          # no shop strip this near a north or south gate: a small square where its street meets the main street
AV_TREE_M = 4.2              # shade trees along the main street stand this far out from the shop fronts
MARKET_M = 220.0             # the market (life.json market_street length_m) ends 80 m short of the palace (or north of the middle)
ROAD_CLEAR_M = 4.0           # a road inside a town runs this far from any block (its 9 m along a street's middle)

def gate_offset_m(s):
    """How far the middle-slot gates stand from the middle of their side (gate_slots): the south and east gates at
    +offset, the north and west gates at -offset (0 for an odd number of 60 m slots)."""
    half = settlement_radius_m(s) * 0.82; n = max(1, int(2 * half / 60.0)); return (n // 2 + 0.5) * 2 * half / n - half

def fill_blocks(a, b, pitch=BLOCK_PITCH_M, st=STREET_M):
    """Blocks filling [a, b] with st-wide streets between them, as near pitch apart as fits: [(a0, a1)]."""
    L = b - a; n = max(1, int(round((L + st) / pitch))); w = (L - (n - 1) * st) / n
    if w > pitch + 2: n += 1; w = (L - (n - 1) * st) / n
    return [(a + i * (w + st), a + i * (w + st) + w) for i in range(n)]

def axis_blocks(c, half, fixed):
    """Block intervals along one axis of a town (c middle, half its half side) around the fixed streets [(a, b)]."""
    lo, hi = c - half + WALL_IN_M, c + half - WALL_IN_M; out = []; cur = lo
    for a, b in sorted(fixed) + [(hi, hi)]:
        a = min(a, hi)
        if a - cur >= MIN_BLOCK_M: out += fill_blocks(cur, a)
        cur = max(cur, b)
    return out

def market_span(s, pal=None):
    """(y south, y north) of the market in the main street (life_plan._market_span with length MARKET_M)."""
    cy = s['pos_km'][1] * 1000.0; y1 = (pal[1] - 80.0) if pal else cy + MARKET_M / 2
    return y1 - MARKET_M, y1

_NET = {}
def street_net(s, RV, blocks, pal, cache=True):
    """The roads inside a walled town: dict(hub=(x, y), routes={(gx, gy, rot): [(x, y) m from the gate to the hub]}).
    They run along the streets only: a grid of street middle lines (both sides of every block, the main street, the
    gate streets, the lane inside the wall) whose pieces keep ROAD_CLEAR_M from every block, the palace and river water;
    the shortest way with the fewest turns (each costs 40 m) from the gate to the hub (the palace forecourt, else the
    middle of the main street, else the street crossing nearest the middle).  A gate with no way gets a straight line."""
    key = (s.get('id'), id(RV))
    if cache and key in _NET and _NET[key][0] is RV: return _NET[key][1]
    cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; half = settlement_radius_m(s) * 0.82; c = ROAD_CLEAR_M
    gates = gates_of(s, RV); lim = half - WALL_BASE_M / 2 - 4.0
    X = [cx] + [gx for gx, gy, rot in gates if abs(math.sin(rot)) < 0.5]; Y = [cy] + [gy for gx, gy, rot in gates if abs(math.sin(rot)) >= 0.5]
    X += [v for b in blocks for v in (b[0] - STREET_M / 2, b[2] + STREET_M / 2)]; Y += [v for b in blocks for v in (b[1] - STREET_M / 2, b[3] + STREET_M / 2)]
    if pal: Y.insert(1, pal[1] - 80.0)
    def lines(vs):                                                                 # one line per street (the gate lines and the middle first)
        out = []
        for v in vs:
            if all(abs(v - u) > 0.5 for u in out): out.append(round(v, 3))
        return out
    X, Y = lines(X), lines(Y)
    X = sorted(x for x in X if abs(x - cx) <= lim + 0.01); Y = sorted(y for y in Y if abs(y - cy) <= lim + 0.01)
    obst = [(b[0] - c, b[1] - c, b[2] + c, b[3] + c) for b in blocks] + ([(pal[0] - 82 - c, pal[1] - 70 - c, pal[0] + 82 + c, pal[1] + 66 + c)] if pal else [])
    def free(a, b):                                                                # an axis-aligned street piece a-b
        x0_, x1_, y0_, y1_ = min(a[0], b[0]), max(a[0], b[0]), min(a[1], b[1]), max(a[1], b[1])
        if any(o[0] < x1_ + 1e-6 and x0_ - 1e-6 < o[2] and o[1] < y1_ + 1e-6 and y0_ - 1e-6 < o[3] for o in obst): return False
        if RV:
            for t in (0.0, 0.5, 1.0):
                if wet_m(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 3.0, RV): return False
        return True
    nx, ny = len(X), len(Y); E_ = {}                                                # (i, j) -> [(i2, j2, length, direction)]
    for j in range(ny):
        for i in range(nx - 1):
            if free((X[i], Y[j]), (X[i + 1], Y[j])):
                L = X[i + 1] - X[i]; E_.setdefault((i, j), []).append((i + 1, j, L, 0)); E_.setdefault((i + 1, j), []).append((i, j, L, 1))
    for i in range(nx):
        for j in range(ny - 1):
            if free((X[i], Y[j]), (X[i], Y[j + 1])):
                L = Y[j + 1] - Y[j]; E_.setdefault((i, j), []).append((i, j + 1, L, 2)); E_.setdefault((i, j + 1), []).append((i, j, L, 3))
    want = (cx, pal[1] - 80.0) if pal else (cx, cy)
    nodes = sorted(E_, key=lambda n: (math.hypot(X[n[0]] - want[0], Y[n[1]] - want[1]), n))
    hub_n = nodes[0] if nodes else None; hub = (X[hub_n[0]], Y[hub_n[1]]) if hub_n else want
    routes = {}
    for g in gates:
        gx, gy, rot = g; f = forward(rot); start = None
        if hub_n:                                                                  # the first street crossing straight in from the gate
            cand = [(n, (X[n[0]] - gx) * -f[0] + (Y[n[1]] - gy) * -f[1]) for n in E_
                    if abs((X[n[0]] - gx) * f[1] - (Y[n[1]] - gy) * f[0]) < 0.01]
            cand = [(d, n) for n, d in cand if d > 4.0]
            if cand: start = min(cand)[1]
        path = None
        if start is not None:                                                      # Dijkstra over (crossing, heading): turns cost 40 m,
            best = {}; hq = [(0.0, start, -1)]; prev = {(start, -1): None}         # the main street counts 0.6 of its length
            while hq:
                d, n, dr = heapq.heappop(hq)
                if (n, dr) in best: continue
                best[(n, dr)] = d
                if n == hub_n:
                    st = (n, dr); path = []
                    while st is not None: path.append(st[0]); st = prev[st]
                    path.reverse(); break
                for i2, j2, L, d2 in E_.get(n, []):
                    n2 = (i2, j2); w = L * (0.6 if d2 >= 2 and abs(X[i2] - cx) < 0.01 else 1.0) + (40.0 if dr not in (-1, d2) else 0.0)
                    if (n2, d2) in best: continue
                    if d + w < best.get(('q', n2, d2), 1e18):
                        best[('q', n2, d2)] = d + w; prev[(n2, d2)] = (n, dr); heapq.heappush(hq, (d + w, n2, d2))
        if path:
            pts = [(gx, gy)] + [(X[i], Y[j]) for i, j in path]
            out = [pts[0]]
            for k in range(1, len(pts) - 1):                                           # keep the turns only
                a, b, c_ = out[-1], pts[k], pts[k + 1]
                if abs((b[0] - a[0]) * (c_[1] - b[1]) - (b[1] - a[1]) * (c_[0] - b[0])) > 1e-6: out.append(b)
            out.append(pts[-1]); routes[g] = out
        else: routes[g] = [(gx, gy), hub]
    net = dict(hub=hub, routes=routes)
    if cache: _NET[key] = (RV, net)
    return net

def town_net(s, RV=()):
    """street_net of a walled town as settlement_plan lays it out (cached per settlement and river set)."""
    key = (s.get('id'), id(RV))
    if key not in _NET or _NET[key][0] is not RV: settlement_plan(s, RV)
    if key not in _NET or _NET[key][0] is not RV:                                    # (a fort without a main street: no trees asked for it)
        items = settlement_plan(s, RV); pal = next((it[1] for it in items if it[0] == 'palace'), None)
        street_net(s, RV, [it[1] for it in items if it[0] == 'lot'], pal)
    return _NET[key][1]

def settlement_plan(s, RV=(), clear=None):
    """Layout of one settlement in world metres, made only from its id (doc 04 C4: city_plan).  Items:
    ('wall', p0, p1, H), ('gate', p, rot), ('tower', p, rot, w, H), ('palace', p), ('lot', (x0, y0, x1, y1), rich,
    shops) (rich 0..1: wealth, highest by the palace; shops: the block edges 0 S, 1 E, 2 N, 3 W that face the main street or
    a gate street; tile_build.lot_plan lays out its houses), ('hut', p, rot, w, d), ('round_hut', p, r), ('tent', p, rot), ('tree', p, size); every item has a seed.
    Town walls are closed: beside a gate they run into its towers, at a corner they cross under a corner tower (only a
    river cuts them)."""
    sid = s.get('id', 'x'); R = random.Random(seed_of('settlement', sid)); kind = str(s.get('kind', 'village'))
    cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; rad = settlement_radius_m(s); items = []
    CL = [c for c in (clear_spots() if clear is None else clear) if math.hypot(c[0] - cx, c[1] - cy) < rad + c[2]]
    def kept_clear(x0_, y0_, x1_, y1_):
        return any(math.hypot(max(x0_, min(c[0], x1_)) - c[0], max(y0_, min(c[1], y1_)) - c[1]) < c[2] for c in CL)
    def wet(x, y, pad): return wet_m(x, y, pad, RV)
    extra = []                                                                         # items added later: own seeds, so the others keep theirs
    if kind in WALLED:
        half = rad * 0.82; H = 7.0 if kind == 'capital' else 5.0
        corners = [(cx - half, cy - half), (cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half)]
        def dry_wall(p0, p1, key):
            if not wet((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 5): extra.append((('wall', p0, p1, H), key))
        slots = gate_slots(s, RV)                                                      # gates only on dry ground (never in a river)
        for k in range(4):
            a, b = corners[k], corners[(k + 1) % 4]; L = math.dist(a, b); n = max(1, int(L / 60.0)); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
            at = lambda d: (a[0] + u[0] * d, a[1] + u[1] * d)                         # point d metres along the side from corner a
            for i in range(n):
                d0, d1 = L * i / n, L * (i + 1) / n
                d0, d1 = d0 - (WALL_BASE_M / 2 if i == 0 else 0), d1 + (WALL_BASE_M / 2 if i == n - 1 else 0)   # walls cross at the corners
                if i == slots[k][1]:                                                   # gate: walls run on into its towers (no gap beside it)
                    gm = L * (i + 0.5) / n; g = GATE_HALF_M - GATE_TUCK_M
                    items.append(('gate', at(gm), math.atan2(b[1] - a[1], b[0] - a[0])))
                    dry_wall(at(d0), at(gm - g), ('gate_wall', k, 0)); dry_wall(at(gm + g), at(d1), ('gate_wall', k, 1))
                elif not wet(*at((d0 + d1) / 2), 5): items.append(('wall', at(d0), at(d1), H))
            if not wet(a[0], a[1], 5): extra.append((('tower', a, math.atan2(b[1] - a[1], b[0] - a[0]), WALL_BASE_M + 1, H + 6.0), ('corner', k)))
        moved = [sl[3] for sl in slots if sl[1] is not None and sl[1] != sl[2] // 2]
        def moved_gate(gt, x0_, y0_, x1_, y1_):                                        # lot in the 18 m street 90 m in from it
            fx, fy = forward(gt[2]); ex, ey = gt[0] - fx * 90.0, gt[1] - fy * 90.0
            d = seg_dist((x0_ + x1_) / 2, (y0_ + y1_) / 2, gt[0], gt[1], ex, ey); return d < 9.0 + math.hypot(x1_ - x0_, y1_ - y0_) / 2
        pal = None
        if kind == 'capital': pal = (cx, cy + half * 0.25); items.append(('palace', pal))
        o = gate_offset_m(s); bl = MIN_BLOCK_M
        if kind == 'fort': fx_ = [(cx + d - STREET_M / 2, cx + d + STREET_M / 2) for d in sorted({-o, o})]
        elif o > AVENUE_M / 2 + STREET_M / 2 + bl:                                         # the main street, and the gate streets beside it
            fx_ = [(cx - AVENUE_M / 2, cx + AVENUE_M / 2), (cx - o - STREET_M / 2, cx - o + STREET_M / 2), (cx + o - STREET_M / 2, cx + o + STREET_M / 2)]
        else: a_ = max(AVENUE_M / 2, o + STREET_M / 2 + 1.0); fx_ = [(cx - a_, cx + a_)]   # (the gates open onto the main street itself)
        fy_ = [(cy + d - STREET_M / 2, cy + d + STREET_M / 2) for d in sorted({-o, o})]     # the streets in from the west and east gates
        gts = [it for it in items if it[0] == 'gate']; blocks = []
        for lx0, lx1 in axis_blocks(cx, half, fx_):
            for ly0, ly1 in axis_blocks(cy, half, fy_):
                mx, my = (lx0 + lx1) / 2, (ly0 + ly1) / 2
                if pal and abs(mx - pal[0]) < 115 and abs(my - pal[1]) < 100: continue
                if kind != 'fort' and (abs(lx1 - (cx - AVENUE_M / 2)) < 0.01 or abs(lx0 - (cx + AVENUE_M / 2)) < 0.01) and lx1 - lx0 < 30 \
                        and any(abs(math.sin(gt[2])) < 0.5 and abs(my - gt[1][1]) < GATE_PLAZA_M for gt in gts): continue   # a square inside the north / south gate
                if any(moved_gate(gt, lx0, ly0, lx1, ly1) for gt in moved): continue         # a street in from a moved gate
                if wet(mx, my, 30) or kept_clear(lx0, ly0, lx1, ly1): continue
                blocks.append((lx0, ly0, lx1, ly1))
        hub = pal or (cx, cy)                                                          # richest by the palace (or the middle), poorest at the walls
        av_w = max([b[2] for b in blocks if (b[0] + b[2]) / 2 < cx] or [None]) if kind != 'fort' else None
        av_e = min([b[0] for b in blocks if (b[0] + b[2]) / 2 > cx] or [None]) if kind != 'fort' else None
        for b in blocks:
            mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
            rich = round(max(0.05, min(0.95, 1.0 - math.hypot(mx - hub[0], my - hub[1]) / (half * 1.1))), 3)
            items.append(('lot', b, rich, block_shops(b, gts, av_w, av_e)))
        if av_w is not None and av_e is not None and kind != 'fort':                   # shade trees along both sides of the main street, off the
            m0, m1 = market_span(s, pal)                                               # market (life_plan._market_span), the palace square and the roads
            RT = street_net(s, RV, blocks, pal, cache=clear is None); segs = [(a, b) for r in RT['routes'].values() for a, b in zip(r, r[1:])]
            y = cy - half + 26.0
            while y < cy + half - 22.0:
                for x in (av_w + AV_TREE_M, av_e - AV_TREE_M):
                    p = (x + R.uniform(-0.4, 0.4), y + R.uniform(-2.0, 2.0))
                    if m0 - 6.0 < p[1] < m1 + 12.0 or (pal and abs(p[1] - pal[1]) < 110.0): continue
                    if any(seg_dist(p[0], p[1], a[0], a[1], b[0], b[1]) < 8.0 for a, b in segs): continue
                    if wet(p[0], p[1], 10) or kept_clear(p[0] - 3, p[1] - 3, p[0] + 3, p[1] + 3): continue
                    items.append(('tree', p, round(R.uniform(1.4, 2.0), 2)))
                y += R.uniform(15.0, 19.0)
    elif kind in CAMPS:
        for k in range(int(10 + rad / 6)):
            a = R.uniform(0, 6.283); d = rad * math.sqrt(R.random()); p = (cx + d * math.cos(a), cy + d * math.sin(a))
            if not wet(p[0], p[1], 15): items.append(('tent', p, R.uniform(0, 6.28)))
    else:                                                                              # village, ghat_village, forest_village, ashrama
        cnt = int(max(5, min(70, (rad / 11) ** 1.5 / 1.6))) if kind != 'ashrama' else 6
        for k in range(cnt):
            a = R.uniform(0, 6.283); d = 10 + (rad - 10) * math.sqrt(R.random()); p = (cx + d * math.cos(a), cy + d * math.sin(a))
            if wet(p[0], p[1], 15) or kept_clear(p[0] - 4, p[1] - 4, p[0] + 4, p[1] + 4): continue
            if R.random() < 0.45: items.append(('round_hut', p, R.uniform(1.8, 2.6)))
            else: items.append(('hut', p, R.uniform(0, 6.28), R.uniform(4, 7), R.uniform(3.5, 5)))
        items.append(('tree', (cx + 6, cy + 4), 2.3))
    return [it + (seed_of(sid, k),) for k, it in enumerate(items)] + [it + (seed_of(sid, *key),) for it, key in extra]

# ================================================================ town blocks (pure Python: city.lots builds them, tests/test_world.py checks them)
LOT_FRONT_M = 1.1            # nothing built stands nearer a block's street edge (life.json house-front strip: -1.0 .. 1.9 m)
LOT_COURT_M = (10.4, 14.0)   # street houses end, back ranges start this far in: the courtyard strip between stays open
LOT_COURT_MIN_M = 28.0       # a block narrower than this (across that edge) has no courtyard strip: its houses stand back to back
#                              (life.json courtyard band 10.6 .. 13.8 m: yards, hearths, cattle, washing)
EDGE_ROT = (0.0, math.pi / 2, math.pi, -math.pi / 2)    # rot of a house fronting block edge 0 S, 1 E, 2 N, 3 W (front out)

def block_edges(b):
    """Edges 0 S, 1 E, 2 N, 3 W of block b = (x0, y0, x1, y1): [(start corner, unit along, unit inward, length)].  The
    along direction is the local +X of a house fronting that edge with rot EDGE_ROT[k] (city.py frame, front -Y)."""
    x0, y0, x1, y1 = b
    return [((x0, y0), (1.0, 0.0), (0.0, 1.0), x1 - x0), ((x1, y0), (0.0, 1.0), (-1.0, 0.0), y1 - y0),
            ((x1, y1), (-1.0, 0.0), (0.0, -1.0), x1 - x0), ((x0, y1), (0.0, -1.0), (1.0, 0.0), y1 - y0)]

def block_shops(b, gates, av_w=None, av_e=None):
    """Edges of block b that face the main north-south street (av_w / av_e: its west and east edge) or the street in from
    a gate (within 200 m of it): their houses are shops."""
    out = set(); mx, my = (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    if av_w is not None and abs(b[2] - av_w) < 0.01: out.add(1)
    if av_e is not None and abs(b[0] - av_e) < 0.01: out.add(3)
    for gt in gates:
        (gx, gy), rot = gt[1], gt[2]; fx, fy = forward(rot); vx, vy = -fx, -fy             # into the town
        if not 0.0 < (mx - gx) * vx + (my - gy) * vy < 200.0: continue
        for k, (p0, u, nin, L) in enumerate(block_edges(b)):
            if abs(u[0] * vx + u[1] * vy) < 0.99: continue                                # the edge runs along the gate street
            mid = (p0[0] + u[0] * L / 2, p0[1] + u[1] * L / 2); side = (mid[0] - gx) * -vy + (mid[1] - gy) * vx
            if abs(side) < 10.0 and -nin[0] * (gx - mid[0]) - nin[1] * (gy - mid[1]) > 0: out.add(k)
    return tuple(sorted(out))

def lot_seed(it):
    """Seed of a 'lot' item's lot_plan: what city.lots draws from city.R once that is seeded with the item's seed (as
    tile_build.build and props.scene_street do), so both build the same houses."""
    return random.Random(it[-1]).getrandbits(48)

def house_corners(h):
    """Ground footprint of a lot_plan house (walls and the porch in front of them): 4 (x, y) corners."""
    c, s_ = math.cos(h['rot']), math.sin(h['rot']); w, d, p = h['w'] / 2, h['d'] / 2, h.get('porch', 0.0)
    return [(h['x'] + x * c - y * s_, h['y'] + x * s_ + y * c) for x, y in ((-w, -d - p), (w, -d - p), (w, d), (-w, d))]

def lot_plan(b, rich=0.2, seed=0, shops=()):
    """Buildings of one town block b = (x0, y0, x1, y1) metres, made only from the seed (so every tile builds it alike):
    [dict(k=kind, x, y, rot, ...)] with x, y in the block's coordinates and rot as ROTATION_RULE (front = forward(rot)).
      'house'  w, d (walls), porch (veranda, balcony posts or shop counter in front of the front wall), storeys 1 | 2,
               wall 'mud' | 'lime' | 'brick' (mud plaster, lime plaster, bare mud brick), roof 'thatch_gable' |
               'thatch_hip' | 'thatch_end' (gable end to the street) | 'tile_gable' | 'tile_hip' | 'barrel' | 'terrace'
               (flat roof with a pavilion), shop, balcony, dado (ochre plinth band), plinth, h1, h2 (storey heights),
               tint, age (0 new .. 1 old: thatch colour and sag, weathering), row 'front' (street) | 'back' (range
               facing the courtyard from inside) | 'yard', edge
      'shrine' a sacred tree on a railed brick platform, in a gap of a street row; 'tree' (s: size); 'well';
      'shed'   open cattle shed on posts (w, d)
    Street houses make a near-closed row along every edge: fronts LOT_FRONT_M + porch in from the street, mostly party
    walls, now and then a lane of 2-3 m, a shrine or a tree in a gap; corner houses take the corners.  Behind them the
    courtyard strip (LOT_COURT_M) stays open; back ranges face it from inside; the middle is a common yard with a well,
    trees and a shed.  rich (0..1) sets widths, storeys, finishes and roofs: by the palace wide two-storey lime-plastered
    houses under clay tile, barrel and terrace roofs; at the walls narrow mud cottages under thatch.  Edges in shops
    get rows of narrow open-fronted shops."""
    R = random.Random(seed_of('lot', seed)); x0, y0, x1, y1 = b; E = block_edges(b); F = LOT_FRONT_M; C0, C1 = LOT_COURT_M
    out = []; rich = max(0.0, min(1.0, float(rich)))
    def at(k, s, off):
        p0, u, n, _ = E[k]; return (p0[0] + u[0] * s + n[0] * off, p0[1] + u[1] * s + n[1] * off)
    def spec(w, shop, row, room):
        """Storeys, finish, roof, porch of one house (room: metres free between its front line and its deepest back)."""
        st = 2 if R.random() < min(0.85, (0.16 + 0.55 * rich + (0.25 if shop else 0.0)) * (0.45 if row == 'back' else 1.0)) else 1
        r = R.random(); wall = 'lime' if r < 0.08 + 0.6 * rich else ('brick' if r < 0.3 + 0.6 * rich else 'mud')
        r = R.random(); p_tile = 0.06 + 0.48 * rich + (0.1 * rich if wall != 'mud' else 0.0); p_bar = 0.05 + 0.15 * rich
        p_ter = 0.14 * rich if st == 2 and w >= 6.0 and row == 'front' else 0.0
        if r < p_tile: roof = R.choice(('tile_gable', 'tile_hip', 'tile_hip'))
        elif r < p_tile + p_bar: roof = 'barrel'
        elif r < p_tile + p_bar + p_ter: roof = 'terrace'
        else: roof = R.choice(('thatch_gable', 'thatch_hip', 'thatch_end') if w < 7.0 else ('thatch_gable', 'thatch_gable', 'thatch_hip', 'thatch_end'))
        porch = 0.0; balcony = False
        if shop: porch = R.uniform(0.9, 1.2)
        elif row == 'front' and R.random() < 0.3 + 0.35 * rich: porch = R.uniform(1.0, 1.4)
        elif row == 'back' and R.random() < 0.35: porch = R.uniform(0.8, 1.1)
        if st == 2: balcony = porch > 0 or R.random() < 0.45
        if room - porch < 4.2: porch = 0.0
        return dict(storeys=st, wall=wall, roof=roof, porch=round(porch, 2), shop=shop, balcony=balcony,
                    dado=wall == 'lime' and R.random() < 0.5, plinth=round(R.uniform(0.25, 0.4) + 0.3 * rich * R.random(), 2),
                    h1=round(R.uniform(2.5, 2.9) + 0.35 * rich, 2), h2=round(R.uniform(2.3, 2.7), 2), tint=round(R.random(), 3),
                    age=round(max(0.0, min(1.0, R.random() * 0.85 + 0.3 * (1.0 - rich) - 0.05)), 3))
    def row(k, a0, a1, base, deep, kind):
        """Houses along edge k from along a0 to a1, front line base (+ porch) in from the edge, backs at most deep in."""
        L = E[k][3]; shop = k in shops and kind == 'front'; segs = []; s = a0
        wlo, whi = ((3.8, 6.4) if shop else (4.5 + 3.0 * rich, 7.5 + 5.0 * rich)) if kind == 'front' else (5.5, 10.5)   # back ranges: long rows of rooms
        p_gap = (0.05, 0.06) if kind == 'front' else (0.18, 0.12)                       # (lane, gap with a shrine / tree)
        while a1 - s > wlo * 0.75:
            if segs:
                r = R.random(); free = s - a0 > C0 + 0.5 and a1 - s > C0 + 6.0       # no lanes at the corners
                if free and r < p_gap[0]: g = R.uniform(2.2, 3.2); segs.append(['lane', s, g]); s += g; continue
                if free and r < p_gap[0] + p_gap[1]:
                    g = R.uniform(3.4, 4.6); segs.append([R.choice(('shrine', 'tree', 'tree')) if kind == 'front' else R.choice(('tree', 'shed', 'lane')), s, g]); s += g; continue
                s += 0.0 if R.random() < 0.6 else R.uniform(0.15, 0.8)                    # party walls, or a slit between
            w = R.uniform(wlo, whi); segs.append(['house', s, w]); s += w
        while segs and segs[-1][0] != 'house': segs.pop()
        if not segs: return []
        if segs[-1][1] + segs[-1][2] > a1:                                             # fit the row to end at a1
            segs[-1][2] = a1 - segs[-1][1]
            if segs[-1][2] < wlo * 0.75: segs.pop()
            while segs and segs[-1][0] != 'house': segs.pop()
        if not segs: return []
        hw = sum(g[2] for g in segs if g[0] == 'house'); gw = segs[-1][1] + segs[-1][2] - a0 - hw
        f_ = (a1 - a0 - gw) / hw if hw > 0 else 1.0; s = a0; got = []
        for g in segs:
            g[1] = s; g[2] = g[2] * f_ if g[0] == 'house' else g[2]; s += g[2]
        for kk, s0, w in segs:
            if kk == 'house':
                S = spec(w, shop, kind, deep - base); f = base + S['porch'] + R.uniform(0.0, 0.35 if kind == 'front' else 0.2)
                dlo, dhi = ((5.5 + 1.0 * rich, 8.0 + 1.0 * rich) if not shop else (6.0, 8.5)) if kind == 'front' else (4.0, 5.6)
                d = min(R.uniform(dlo, dhi), deep - f)
                if d < 3.2: continue
                x, y = at(k, s0 + w / 2, f + d / 2)
                h = dict(k='house', x=round(x, 3), y=round(y, 3), rot=EDGE_ROT[k], w=round(w, 3), d=round(d, 3), row=kind, edge=k, s0=s0, back=f + d, **S)
                if S['roof'] == 'thatch_end' and w > d * 1.3: h['roof'] = 'thatch_hip'
                got.append(h)
            elif kk == 'shrine': x, y = at(k, s0 + w / 2, base + 1.9); got.append(dict(k='shrine', x=round(x, 3), y=round(y, 3), rot=EDGE_ROT[k], s0=s0, back=base + 3.5))
            elif kk == 'tree': x, y = at(k, s0 + w / 2, base + R.uniform(1.4, 2.6)); got.append(dict(k='tree', x=round(x, 3), y=round(y, 3), s=round(R.uniform(0.8, 1.25), 2), s0=s0, back=0.0))
            elif kk == 'shed' and deep - base > 4.5:
                d = min(4.5, deep - base - 0.3); x, y = at(k, s0 + w / 2, base + 0.3 + d / 2)
                got.append(dict(k='shed', x=round(x, 3), y=round(y, 3), rot=EDGE_ROT[k], w=round(w - 0.6, 2), d=round(d, 2), s0=s0, back=base + 0.3 + d))
        return got
    def corner(rw, lo, hi):
        """Deepest back of the row's houses whose along span meets [lo, hi]."""
        return max([h['back'] for h in rw if h['k'] in ('house', 'shed') and h['s0'] < hi and h['s0'] + h['w'] > lo] or [0.0])
    def ring(base, deep_of, kind):
        W_, D_ = x1 - x0, y1 - y0; rows = {}
        for k in (0, 2):                                                               # south and north rows take the corners
            lo = base if kind == 'back' else F
            rows[k] = row(k, lo, W_ - lo, base, deep_of(D_), kind)
        z = C0 + 0.3 if kind == 'front' else C1 + 6.3                                # how far in the east / west row reaches
        lo = base if kind == 'back' else F
        cd = lambda k, end: corner(rows[k], W_ - z, W_) if end else corner(rows[k], 0.0, z)
        a0 = max(lo, cd(0, True) + 0.3); a1 = D_ - max(lo, cd(2, False) + 0.3); rows[1] = row(1, a0, a1, base, deep_of(W_), kind) if a1 - a0 > 3.0 else []
        a0 = max(lo, cd(2, True) + 0.3); a1 = D_ - max(lo, cd(0, False) + 0.3); rows[3] = row(3, a0, a1, base, deep_of(W_), kind) if a1 - a0 > 3.0 else []
        return [h for k in range(4) for h in rows[k]]
    front = ring(F, lambda perp: min(C0, perp / 2 - 0.3), 'front'); out += front
    W_, D_ = x1 - x0, y1 - y0
    if min(W_, D_) - 2 * C1 > 9.0:                                                     # back ranges round the inner yard
        back = ring(C1, lambda perp: min(C1 + 6.0, perp / 2 - 1.5), 'back'); out += back
        ins = max([h['back'] for h in back] or [C1]) if back else C1
        ix0, iy0, ix1, iy1 = x0 + ins + 1.0, y0 + ins + 1.0, x1 - ins - 1.0, y1 - ins - 1.0
        if ix1 - ix0 > 4.0 and iy1 - iy0 > 4.0:                                       # the common yard: a well, trees, a shed or cottages
            wx, wy = (ix0 + ix1) / 2 + R.uniform(-0.2, 0.2) * (ix1 - ix0), (iy0 + iy1) / 2 + R.uniform(-0.2, 0.2) * (iy1 - iy0)
            out.append(dict(k='well', x=round(wx, 3), y=round(wy, 3)))
            nx_, ny_ = max(1, int((ix1 - ix0) // 11.0)), max(1, int((iy1 - iy0) // 11.0)); cw, ch = (ix1 - ix0) / nx_, (iy1 - iy0) / ny_; big = nx_ * ny_ > 4
            if not big:                                                                # a small yard: shade trees and a shed in its corners
                cs = [(ix0, iy0), (ix1, iy0), (ix1, iy1), (ix0, iy1)]; R.shuffle(cs); shed_ = min(ix1 - ix0, iy1 - iy0) > 9.0 and R.random() < 0.45
                for q, (qx, qy) in enumerate(cs[:3]):
                    qx += 1.6 if qx == ix0 else -1.6; qy += 1.6 if qy == iy0 else -1.6
                    if q == 0 and shed_:
                        sw, sd = R.uniform(3.6, 4.6), R.uniform(3.0, 3.4); qx += (sw / 2 - 1.2) * (1 if qx < wx else -1); qy += (sd / 2 - 1.2) * (1 if qy < wy else -1)
                        if abs(qx - wx) > sw / 2 + 1.6 or abs(qy - wy) > sd / 2 + 1.6: out.append(dict(k='shed', x=round(qx, 3), y=round(qy, 3), rot=0.0, w=round(sw, 2), d=round(sd, 2)))
                    elif R.random() < 0.8 and math.hypot(qx - wx, qy - wy) > 3.0: out.append(dict(k='tree', x=round(qx, 3), y=round(qy, 3), s=round(R.uniform(0.9, 1.4), 2)))
                nx_ = ny_ = 0
            for i in range(nx_):
                for j in range(ny_):
                    cx_, cy_ = ix0 + (i + 0.5) * cw, iy0 + (j + 0.5) * ch; r = R.random()
                    if math.hypot(cx_ - wx, cy_ - wy) < 4.5: cx_, cy_ = cx_ + (3.0 if cx_ < wx else -3.0), cy_   # (the well keeps its space)
                    if r < (0.45 if big else 0.12) and min(cw, ch) > 7.5:
                        w, d = R.uniform(4.5, 6.5), R.uniform(3.8, 4.8); S = spec(w, False, 'back', 9.0); S['porch'] = 0.0
                        if math.hypot(cx_ - wx, cy_ - wy) > 6.5: out.append(dict(k='house', x=round(cx_, 3), y=round(cy_, 3), rot=R.choice(EDGE_ROT), w=round(w, 3), d=round(d, 3), row='yard', edge=-1, **S))
                    elif r < (0.6 if big else 0.4) and min(cw, ch) > 6.0:
                        if math.hypot(cx_ - wx, cy_ - wy) > 5.0: out.append(dict(k='shed', x=round(cx_, 3), y=round(cy_, 3), rot=R.choice(EDGE_ROT), w=round(R.uniform(3.5, 5.0), 2), d=round(R.uniform(3.0, 3.8), 2)))
                    elif r < 0.85: out.append(dict(k='tree', x=round(cx_ + R.uniform(-1.5, 1.5), 3), y=round(cy_ + R.uniform(-1.5, 1.5), 3), s=round(R.uniform(0.9, 1.4), 2)))
    for h in out:
        h.pop('s0', None); h.pop('back', None)
    return out

def anchor(it):
    """World metre point that decides which tile builds an item."""
    if it[0] == 'wall': return ((it[1][0] + it[2][0]) / 2, (it[1][1] + it[2][1]) / 2)
    if it[0] == 'lot': b = it[1]; return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
    return it[1]

# ================================================================ axes and the rotation rule (doc 14 B3, doc 15 4.2 #6)
# Every builder in city.py makes a thing in its own frame with its FRONT (door, gate torana, street side) towards local
# -Y, then turns it by rot (radians, counter-clockwise seen from above, Blender Z up).  So rot = 0 faces SOUTH, and in
# tile metres (east, north) the front points along forward(rot) = (sin rot, -cos rot).  A gate in the south wall has
# rot 0 and faces south (out of the town); a gate in the north wall has rot pi and faces north.
# Unity (X east, Z north, Y up; yaw about +Y, clockwise seen from above, yaw 0 = looking north along +Z): a prefab whose
# front faces +Z gets  yaw_deg = 180 - degrees(rot)  (taken into 0..360).  Doc 14's "yaw = -rot" is this rule for a
# prefab whose front faces -Z (KitYawOffsetDeg = 180 for +Z kits).  The static meshes are already turned: no yaw.
ROTATION_RULE = dict(
    tile_local='metres from the tile south-west corner: pos[0] east, pos[1] north, z up (height above the water line z = 0)',
    glb='glTF x = east, glTF y = up, glTF -z = north (tile-local metres), the same in _terrain, _static and _collision.glb',
    rot='radians, counter-clockwise seen from above; rot 0 = the front (door, gate opening) faces SOUTH',
    forward='front direction in (east, north) = (sin rot, -cos rot)',
    unity_yaw_deg='(180 - rot * 57.29578) mod 360: Unity yaw about +Y, 0 = facing north (+Z), for a prefab whose front faces +Z',
    unity_position='unity.x = east m, unity.z = north m, unity.y = z (plus the tile and floating-origin offsets, doc 14 B3)')

def forward(rot):
    """Unit front direction (east, north) of a thing placed with rot (see ROTATION_RULE)."""
    return (math.sin(rot), -math.cos(rot))

def unity_yaw_deg(rot):
    """Unity yaw in degrees (about +Y, clockwise from north) that turns a +Z-facing prefab to face forward(rot)."""
    return round((180.0 - math.degrees(rot)) % 360.0, 2)

def pois_in(W, box):
    out = []
    for r in W.get('regions', []):
        for p in r.get('poi', []) or []:
            if p.get('pos_km') and inside(p['pos_km'], box): out.append(dict(id=p.get('id'), name=p.get('name'), kind=p.get('kind'), pos_km=p['pos_km'], unlock_chapter=p.get('unlock_chapter', r.get('unlock_chapter'))))
    return out

# ================================================================ Blender part
GROUNDS = ('plain', 'forest', 'dry', 'rock', 'sand', 'town')
PALETTE = {'plain': [(0.16, 0.13, 0.075), (0.085, 0.11, 0.035), (0.20, 0.165, 0.095), (0.06, 0.09, 0.03)],
           'forest': [(0.05, 0.065, 0.025), (0.09, 0.075, 0.04), (0.035, 0.055, 0.02), (0.07, 0.08, 0.035)],
           'dry': [(0.30, 0.23, 0.14), (0.22, 0.17, 0.10), (0.36, 0.29, 0.18), (0.15, 0.14, 0.07)],
           'rock': [(0.20, 0.19, 0.17), (0.13, 0.12, 0.11), (0.26, 0.24, 0.21), (0.08, 0.10, 0.05)],
           'sand': [(0.42, 0.37, 0.27), (0.35, 0.30, 0.21), (0.48, 0.42, 0.31), (0.25, 0.24, 0.14)],
           'town': [(0.24, 0.19, 0.125), (0.20, 0.16, 0.10), (0.28, 0.225, 0.15), (0.17, 0.14, 0.09)],      # packed earth and dust of streets
           'silt': [(0.25, 0.215, 0.15), (0.20, 0.175, 0.12), (0.29, 0.25, 0.175), (0.17, 0.155, 0.10)],   # river sand and silt
           'mud': [(0.075, 0.065, 0.045), (0.10, 0.085, 0.055), (0.06, 0.055, 0.04), (0.09, 0.08, 0.05)]}  # wet mud at the water

def ground_grid(W):
    """Ground kind of every tile, keyed by its grid (x, y)."""
    return {(int(t['x']), int(t['y'])): BIOMES[biome_of(t)]['ground'] for t in W.get('tiles', []) if 'x' in t}

def biome_grid(W):
    """Biome key of every tile, keyed by its grid (x, y)."""
    return {(int(t['x']), int(t['y'])): biome_of(t) for t in W.get('tiles', []) if 'x' in t}

def biome_weights(W):
    """weights(x_km, y_km) -> {biome key: weight}: each tile's biome in its middle, borders moved by world noise and
    blended over ~400 m (world_shape.biome_field); the same at a point whatever tile asks."""
    return WS.biome_field(biome_grid(W), 'plain', tile_km(W))

def ground_weights(W):
    """weights(x_km, y_km) -> {ground kind: weight} (from biome_weights); packed earth ('town') inside town walls and,
    patchy, around villages."""
    bw = biome_weights(W)
    towns = [(s['pos_km'][0], s['pos_km'][1], settlement_radius_m(s) / 1000.0, str(s.get('kind')) in WALLED) for s in all_settlements(W)]
    def weights(wx, wy):
        out = {}
        for k, v in bw(wx, wy).items(): g = BIOMES[k]['ground']; out[g] = out.get(g, 0.0) + v
        t = 0.0
        for (sx, sy, r, walled) in towns:
            if walled:
                h = r * 0.82; e = max(abs(wx - sx), abs(wy - sy)) - h               # km outside the wall line
                if e < 0.04: t = max(t, 1.0 - WS.smooth((e + 0.01) / 0.05))
            else:
                e = math.hypot(wx - sx, wy - sy) - r * 0.8
                if e < 0.05: t = max(t, 0.6 * (1.0 - WS.smooth(e / 0.05)) * WS.smooth(0.5 + WS.noise2(wx * 40.0, wy * 40.0, 61)))
        if t > 0:
            out = {g: v * (1 - t) for g, v in out.items()}; out['town'] = out.get('town', 0.0) + t
        return out
    return weights

def terrain_mat(offset=(0.0, 0.0)):
    """Ground seen from far: soil and grass patches at 10-300 m scale (no small photo tiles that repeat), darker in hollows.
    One palette per ground kind, mixed by the mesh attributes f_<kind> (see build); noise in WORLD metres (object
    position + tile offset), so the pattern runs on across tile edges."""
    import bpy
    m = bpy.data.materials.new('terrain'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Ln = nt.links; pr = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord'); off = N.new('ShaderNodeVectorMath'); off.operation = 'ADD'; off.inputs[1].default_value = (offset[0], offset[1], 0.0)
    Ln.new(tc.outputs['Object'], off.inputs[0])
    def nz(scale, det=4, rough=0.6):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rough
        Ln.new(off.outputs['Vector'], n.inputs['Vector']); return n
    big, mid, fine = nz(0.004, 5, 0.55), nz(0.03, 6, 0.6), nz(0.4, 3, 0.5)
    def palette(C):
        r1 = N.new('ShaderNodeValToRGB'); r1.color_ramp.elements[0].color = C[0] + (1,); r1.color_ramp.elements[1].color = C[1] + (1,)
        r1.color_ramp.elements[0].position = 0.38; r1.color_ramp.elements[1].position = 0.62; Ln.new(big.outputs['Fac'], r1.inputs['Fac'])
        r2 = N.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].color = C[2] + (1,); r2.color_ramp.elements[1].color = C[3] + (1,)
        r2.color_ramp.elements[0].position = 0.35; r2.color_ramp.elements[1].position = 0.65; Ln.new(mid.outputs['Fac'], r2.inputs['Fac'])
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; Ln.new(fine.outputs['Fac'], mx.inputs['Factor']); Ln.new(r1.outputs['Color'], mx.inputs[6]); Ln.new(r2.outputs['Color'], mx.inputs[7])
        return mx.outputs[2]
    col = palette(PALETTE[GROUNDS[0]])
    for g in GROUNDS[1:] + ('silt', 'mud'):                                     # sequential mix: f_g = w_g / (w_0 + ... + w_g); then river banks
        at = N.new('ShaderNodeAttribute'); at.attribute_name = 'f_' + g
        mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; Ln.new(at.outputs['Fac'], mx.inputs['Factor']); Ln.new(col, mx.inputs[6]); Ln.new(palette(PALETTE[g]), mx.inputs[7]); col = mx.outputs[2]
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 25.0
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 0.5
    Ln.new(col, mul.inputs[6]); Ln.new(ao.outputs['AO'], mul.inputs[7]); Ln.new(mul.outputs[2], pr.inputs['Base Color'])
    pr.inputs['Roughness'].default_value = 0.95
    bm = N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.25; Ln.new(fine.outputs['Fac'], bm.inputs['Height']); Ln.new(bm.outputs['Normal'], pr.inputs['Normal'])
    return m

def river_mat():
    """River water seen from above: dark green-brown in the deep middle, silty and lighter in the shallows at the shores
    (mesh attribute 'shore'), slow ripples and smooth / rough patches stretched along the flow."""
    import bpy
    m = bpy.data.materials.new('river'); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Ln = nt.links; pr = N['Principled BSDF']
    at = N.new('ShaderNodeAttribute'); at.attribute_name = 'shore'
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.02; nz.inputs['Detail'].default_value = 3; Ln.new(tc.outputs['Object'], nz.inputs['Vector'])
    sh = N.new('ShaderNodeMath'); sh.operation = 'MULTIPLY'; Ln.new(at.outputs['Fac'], sh.inputs[0]); sh.inputs[1].default_value = 0.75
    mixf = N.new('ShaderNodeMath'); mixf.operation = 'MULTIPLY_ADD'; Ln.new(nz.outputs['Fac'], mixf.inputs[0]); mixf.inputs[1].default_value = 0.25; Ln.new(sh.outputs[0], mixf.inputs[2])
    rp = N.new('ShaderNodeValToRGB'); E_ = rp.color_ramp.elements
    E_[0].position = 0.5; E_[0].color = (0.030, 0.045, 0.036, 1); E_[1].position = 0.98; E_[1].color = (0.085, 0.08, 0.055, 1)
    mid = E_.new(0.8); mid.color = (0.045, 0.056, 0.042, 1)
    Ln.new(mixf.outputs[0], rp.inputs['Fac']); Ln.new(rp.outputs['Color'], pr.inputs['Base Color'])
    pr.inputs['Roughness'].default_value = 0.08
    try: pr.inputs['Specular IOR Level'].default_value = 0.6
    except Exception: pass
    rip = N.new('ShaderNodeTexNoise'); rip.inputs['Scale'].default_value = 0.35; rip.inputs['Detail'].default_value = 4
    bm = N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.2; bm.inputs['Distance'].default_value = 0.5
    Ln.new(tc.outputs['Object'], rip.inputs['Vector']); Ln.new(rip.outputs['Fac'], bm.inputs['Height']); Ln.new(bm.outputs['Normal'], pr.inputs['Normal'])
    return m

def make_height(W, box):
    """height(x_km, y_km) in metres for points of this tile (and its border): world noise + blended hills (through the
    same warped position as the biomes) + river beds."""
    from mathutils import noise, Vector
    AMP = amp_grid(W); K = tile_km(W); RV = near_lines(rivers(W), box, 1.0); BASE = 3.0      # land 3 m and more above the water line (z = 0)
    def amp_at(wx, wy):
        px, py = WS.warp(wx, wy); fx, fy = px / K - 0.5, py / K - 0.5; i, j = math.floor(fx), math.floor(fy); u, w = fx - i, fy - j
        g = lambda a, b: AMP.get((a, b), BIOMES['plain']['hills'])
        return g(i, j) * (1 - u) * (1 - w) + g(i + 1, j) * u * (1 - w) + g(i, j + 1) * (1 - u) * w + g(i + 1, j + 1) * u * w
    def height(wx, wy):
        n0 = noise.fractal(Vector((wx * 0.35, wy * 0.35, 0.0)), 0.5, 2.0, 5, noise_basis='PERLIN_NEW') * 0.8 + 0.2 * noise.noise(Vector((wx * 2.1, wy * 2.1, 7.0)))
        h = BASE + amp_at(wx, wy) * (0.5 + 0.5 * max(-1.0, min(1.0, n0))) + 1.0 * noise.noise(Vector((wx * 6.0, wy * 6.0, 3.0)))
        if RV: h = RV.carve(wx, wy, h)                                                     # round bed under the water, low bank
        return h
    return height, RV

def reed_clump(mb, x, y, s, rot, R_):
    """A clump of reeds: thin blades leaning out from one root (2 m tall), so it reads from above as well."""
    vs, fs = [], []
    for k in range(7):
        a = rot + k * 0.9 + R_.uniform(-0.3, 0.3); lean = s * R_.uniform(0.5, 1.1); h = s * R_.uniform(1.4, 2.4); w_ = 0.16 * s
        c, sn = math.cos(a), math.sin(a); n = len(vs)
        vs += [(x - sn * w_, y + c * w_, 0.0), (x + sn * w_, y - c * w_, 0.0), (x + c * lean, y + sn * lean, h)]; fs.append((n, n + 1, n + 2))
    mb.add('reed', vs, fs)

def terrain_layers(v, gw, fac, x0, y0):
    """PBR ground layers of the terrain mesh (tile_export.export_terrain, sets in pbr_lib): ([(set, alpha per corner)],
    macro colour per corner).  Land: dry earth under everything, then forest litter, trodden town earth and patchy grass
    (grass where the ground kind is 'plain' or, thinner, 'dry', patchy by world noise); then river sand / silt and wet
    mud at the water (the f_silt and f_mud blends of terrain_mat).  Weights become successive blends: alpha_k =
    w_k / (w_0 + ... + w_k).  Macro colour: brightness and warmth from world noise at ~60 m and ~250 m, so the
    repeating detail never shows a pattern from afar; all from world coordinates, so tiles meet."""
    L = {k: [] for k in ('ground_earth', 'ground_forest', 'ground_town', 'ground_grass')}; macro = []
    for (lx, ly, lz), w in zip(v, gw):
        wx, wy = x0 + lx / 1000.0, y0 + ly / 1000.0
        grassy = min(1.0, max(0.0, 0.5 + 0.9 * WS.noise2(wx * 7.0, wy * 7.0, 401) + 0.35 * WS.noise2(wx * 25.0, wy * 25.0, 405)))
        pl, dr, fo, ro, sa, tw = (w.get(k, 0.0) for k in ('plain', 'dry', 'forest', 'rock', 'sand', 'town'))
        L['ground_earth'].append(dr + ro + pl * (1.0 - 0.9 * grassy) + 0.3 * fo + sa * 0.3 + 1e-6)
        L['ground_forest'].append(0.7 * fo)
        L['ground_town'].append(tw)
        g2 = min(1.0, max(0.0, (grassy - 0.3) * 2.5))                                # real patches: bare between, thick inside
        L['ground_grass'].append(pl * 1.6 * g2 + dr * 0.6 * g2 + 0.25 * fo + 0.4 * sa * g2 + tw * 1.5 * min(1.0, max(0.0, (grassy - 0.55) * 3.0)))   # weeds where the town is little trodden
        n1 = 0.8 * WS.noise2(wx * 9.0, wy * 9.0, 402) + 0.4 * WS.noise2(wx * 30.0, wy * 30.0, 406); n2 = WS.fbm2(wx * 4.0, wy * 4.0, 403, 2); n3 = WS.noise2(wx * 12.0, wy * 12.0, 404)
        b = min(1.0, max(0.45, 0.8 + 0.5 * n1 + 0.2 * n2))                           # ~30 m to ~250 m light and dark ground
        macro.append((b, b * (0.96 - 0.04 * n3), b * (0.9 - 0.1 * n3)))               # warm / cool
    out, acc = [], None
    for k, ws in L.items():
        ws = [max(0.0, x) for x in ws]
        if acc is None: acc = list(ws); out.append((k, [1.0] * len(ws))); continue
        acc = [a + x for a, x in zip(acc, ws)]; out.append((k, [x / a if a > 1e-9 else 0.0 for x, a in zip(ws, acc)]))
    out += [('ground_silt', fac['silt']), ('ground_mud', fac['mud'])]
    return out, macro

def build(tid):
    import bpy
    import city, real as RL
    W = load_world(); t = tile_by_id(W, tid); r = region_of(W, t); box = tile_box(W, t)
    bk = biome_of(t, r); biome_key_ = bk; B = BIOMES[bk]; x0, y0, x1, y1 = box; biome_grid_ = biome_grid(W); S = (x1 - x0) * 1000.0; OX, OY = x0 * 1000.0, y0 * 1000.0
    R = random.Random(seed_of('tile', tid)); city.R.seed(seed_of('tile', tid, 'city'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    height, RV = make_height(W, box); RD = near_lines(roads(W), box, 0.2); RVW = rivers(W)
    step = float(E('GRID_M', '10')); n = int(round(S / step)) + 1                 # local metres from the tile's south-west corner
    v = [(i * step, j * step, height(x0 + i * step / 1000.0, y0 + j * step / 1000.0)) for j in range(n) for i in range(n)]
    f = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)]
    me = bpy.data.meshes.new('terrain_' + tid); me.from_pydata(v, [], f); me.update(); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ter = bpy.data.objects.new('terrain_' + tid, me); bpy.context.scene.collection.objects.link(ter)
    Hz = [p[2] for p in v]
    def hz(lx, ly):
        i = max(0, min(n - 2, int(lx / step))); j = max(0, min(n - 2, int(ly / step))); u = min(1, max(0, lx / step - i)); w = min(1, max(0, ly / step - j))
        a = Hz[j * n + i]; b = Hz[j * n + i + 1]; c = Hz[(j + 1) * n + i]; d = Hz[(j + 1) * n + i + 1]
        return a * (1 - u) * (1 - w) + b * u * (1 - w) + c * (1 - u) * w + d * u * w
    edges = dict(south=[round(Hz[i], 3) for i in range(n)], north=[round(Hz[(n - 1) * n + i], 3) for i in range(n)],
                 west=[round(Hz[j * n], 3) for j in range(n)], east=[round(Hz[j * n + n - 1], 3) for j in range(n)])
    bwt = biome_weights(W); gweights = ground_weights(W); fac = {g: [] for g in GROUNDS[1:] + ('silt', 'mud')}; gw_all = []
    for (lx, ly, lz) in v:
        wx, wy = x0 + lx / 1000.0, y0 + ly / 1000.0; w = gweights(wx, wy); acc = w.get(GROUNDS[0], 0.0); gw_all.append(w)
        for g in GROUNDS[1:]: acc += w.get(g, 0.0); fac[g].append(w.get(g, 0.0) / acc if acc > 1e-9 else 0.0)
        silt = mud = 0.0                                                            # river banks: sand and silt, wet mud at the water
        bk = RV.banks(wx, wy) if RV else None
        if bk:
            e, bank, fade, bare = bk; j = max(0.15, 1.0 + 0.9 * WS.noise2(wx * 6.0, wy * 6.0, 56) + 0.35 * WS.noise2(wx * 28.0, wy * 28.0, 55))
            bank *= 1.0 - 0.55 * w.get('forest', 0.0)                                  # sand bars come and go along the bank
            silt = 1.0 - WS.smooth((e - 0.55 * bank * j) / (0.6 * bank + 4.0))
            mud = (1.0 - WS.smooth((e - bare - 1.5 - 2.5 * j) / 5.0)) * WS.smooth((fade - 0.25) / 0.4) * (lz < WS.WATER_Z + 1.2)
        fac['silt'].append(silt); fac['mud'].append(mud)
    for g, vals in fac.items(): at = me.attributes.new('f_' + g, 'FLOAT', 'POINT'); at.data.foreach_set('value', vals)
    ground_layers = terrain_layers(v, gw_all, fac, x0, y0)
    M = city.materials(); RL.upgrade(M); M['river'] = river_mat()
    M['reed'] = city.tinted('reed', [(0.11, 0.13, 0.04), (0.20, 0.18, 0.08), (0.08, 0.11, 0.03), (0.25, 0.21, 0.10)], rough=0.8, n1=0.5, n2=3.0, bump=0.2, base_dirt=False, var=(0.7, 1.1))
    M['crop'] = city.tinted('crop_far', [(0.10, 0.13, 0.04), (0.20, 0.17, 0.075), (0.13, 0.14, 0.05), (0.16, 0.12, 0.07), (0.08, 0.11, 0.035), (0.22, 0.18, 0.085)], rough=0.9, n1=0.08, n2=2.0, bump=0.4, base_dirt=False, stripes=(9, 0.4, 1)); me.materials.append(terrain_mat((OX, OY)))
    place = dict(trees=[], buildings=[], fields=[], settlements=[], roads=[], markers=pois_in(W, box), reeds=[])
    class KMB(city.MB):                                                           # tags every face with (part, piece) for the export
        def __init__(s):
            super().__init__(); s.tags = {}; s.parts = {0: ('misc', 'none')}; s.part = 0; s.call = 0
        def begin(s, kind, mode):                                                # mode: 'hull' (one collider), 'pieces' (one per big piece), 'none'
            s.part = len(s.parts); s.parts[s.part] = (kind, mode); return s.part
        def add(s, mat, verts, faces, tint=None, frame=None, vt=None):
            out = super().add(mat, verts, faces, tint, frame, vt); s.call += 1
            s.tags.setdefault(mat, []).extend([(s.part, s.call)] * len(faces)); return out
    def one_part(fn):                                                             # each house / hut / cow inside a block is its own collider
        if getattr(fn, 'one_part', False): return fn
        def w(mb_, *a, **k):
            prev = getattr(mb_, 'part', None)
            if prev is None: return fn(mb_, *a, **k)
            mb_.begin(mb_.parts[prev][0], 'hull')
            try: return fn(mb_, *a, **k)
            finally: mb_.part = prev
        w.one_part = True; return w
    for nm in ('hut', 'house2', 'round_hut', 'stall', 'cow', 'cart', 'townhouse', 'tree_shrine', 'well', 'shed'): setattr(city, nm, one_part(getattr(city, nm)))
    mb = KMB(); mb.trees = []
    loc = lambda p: (p[0] - OX, p[1] - OY)                                        # world metres -> tile metres
    # ---- roads: 10 m pieces of the world polylines whose middle is in this tile (inside town walls the streets take over)
    walls = [(s['pos_km'][0], s['pos_km'][1], settlement_radius_m(s) * 0.82 / 1000) for s in all_settlements(W) if str(s.get('kind')) in WALLED]
    mb.begin('road', 'none')
    for rid, pts, wid, cls in RD:
        n_in = 0
        for a, b in pieces(pts):
            ct = clip_t(a, b, box)
            if not ct: continue
            a, b = (a[0] + (b[0] - a[0]) * ct[0], a[1] + (b[1] - a[1]) * ct[0]), (a[0] + (b[0] - a[0]) * ct[1], a[1] + (b[1] - a[1]) * ct[1])
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if any(abs(mid[0] - wx_) < h_ and abs(mid[1] - wy_) < h_ for wx_, wy_, h_ in walls): continue
            d, w = river_at(mid[0], mid[1], RV) if RV else (1e9, 0)
            if d * 1000 < w / 2: continue                                            # fords and ferries: the road stops at the water
            ax, ay = a[0] * 1000 - OX, a[1] * 1000 - OY; bx, by = b[0] * 1000 - OX, b[1] * 1000 - OY; L = math.hypot(bx - ax, by - ay) or 1
            nx_, ny_ = -(by - ay) / L * wid / 2, (bx - ax) / L * wid / 2; ex, ey = (bx - ax) / L * 0.6, (by - ay) / L * 0.6
            mb.add('road', [(ax - nx_ - ex, ay - ny_ - ey, 0.1), (bx - nx_ + ex, by - ny_ + ey, 0.1), (bx + nx_ + ex, by + ny_ + ey, 0.1), (ax + nx_ - ex, ay + ny_ - ey, 0.1)], [(0, 1, 2, 3)], tint=0.5)
            n_in += 1
        if n_in: place['roads'].append(dict(id=rid, cls=cls, pieces=n_in))
    mb.begin('river', 'none'); river_shore = []                                    # per water vertex: 0 mid-river .. 1 at the shore
    # ---- river surfaces: one smooth ribbon per river (world_shape.ribbon), cut exactly at the tile edge, so the
    #      ribbons of neighbour tiles meet; the bigger river lies on top where a tributary joins it
    for order, (rid, pts, ws) in enumerate(sorted(RV, key=lambda r: -max(r[2]))):
        vs, fs, idx, shore = [], [], {}, []; z = WS.WATER_Z - 0.01 * order
        for poly in WS.ribbon(pts, ws, box):
            f_ = []
            for (px_, py_, sh_) in poly:
                key = (round(px_, 7), round(py_, 7))
                if key not in idx: idx[key] = len(vs); vs.append((px_ * 1000 - OX, py_ * 1000 - OY, z)); shore.append(sh_)
                if not f_ or f_[-1] != idx[key]: f_.append(idx[key])
            if len(f_) > 1 and f_[0] == f_[-1]: f_.pop()
            if len(f_) >= 3: fs.append(tuple(f_))
        if fs: mb.add('river', vs, fs, tint=0.5); river_shore.extend(shore)
    # ---- settlements: items whose anchor is in this tile (houses stand level on the highest ground under them)
    city.GROUND = hz
    for s in all_settlements(W):
        rad = settlement_radius_m(s); cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000
        if cx + rad < OX or cx - rad > OX + S or cy + rad < OY or cy - rad > OY + S: continue
        built = 0
        for it in settlement_plan(s, RVW):                                         # all rivers: every tile of a town lays it out alike
            ax_, ay_ = anchor(it)
            if not inside((ax_ / 1000, ay_ / 1000), box): continue
            city.R.seed(it[-1]); k = it[0]; built += 1
            mb.begin({'wall': 'wall', 'tower': 'wall', 'gate': 'gate', 'palace': 'palace', 'tent': 'tent'}.get(k, 'house'), 'pieces' if k in ('gate', 'palace') else 'hull')
            if k == 'wall': city.wall_run(mb, loc(it[1]), loc(it[2]), H=it[3])
            elif k == 'tower': p = loc(it[1]); city.tower(mb, p[0], p[1], it[2], w=it[3], H=it[4], roof='hip')
            elif k == 'gate': p = loc(it[1]); city.gate(mb, p[0], p[1], it[2]); place['buildings'].append(dict(kind='gate', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 3)))
            elif k == 'palace': p = loc(it[1]); city.palace(mb, p[0], p[1]); place['buildings'].append(dict(kind='palace', pos=[round(p[0], 1), round(p[1], 1)]))
            elif k == 'lot':
                b = it[1]; city.lots(mb, b[0] - OX, b[1] - OY, b[2] - OX, b[3] - OY, rich=it[2], dens=0.95, trees=True, shops=it[3], seed=lot_seed(it))
                place['buildings'].append(dict(kind='town_block', box=[round(b[0] - OX, 1), round(b[1] - OY, 1), round(b[2] - OX, 1), round(b[3] - OY, 1)]))
            elif k == 'hut': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], it[3], it[4]); place['buildings'].append(dict(kind='hut', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 2)))
            elif k == 'round_hut': p = loc(it[1]); city.round_hut(mb, p[0], p[1], it[2]); place['buildings'].append(dict(kind='round_hut', pos=[round(p[0], 1), round(p[1], 1)]))
            elif k == 'tent': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], 4.0, 3.0, roof='gable'); place['buildings'].append(dict(kind='tent', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 2)))
            elif k == 'tree': p = loc(it[1]); rt = random.Random(it[-1]); mb.trees.append((p[0], p[1], it[2], rt.random(), rt.random()))
        p = loc((cx, cy))
        place['settlements'].append(dict(id=s.get('id'), name=s.get('name'), kind=s.get('kind'), pos=[round(p[0], 1), round(p[1], 1)], radius=round(rad), items_here=built))
    city.GROUND = None
    # ---- street life: props and animals in sets (pipeline/life_plan.py + game/world/life.json); LIFE=0 skips
    place['life'] = []
    if os.environ.get('LIFE', '1') != '0':
        import life_plan as LP
        for s in all_settlements(W):
            rad = settlement_radius_m(s) + 450; cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000
            if cx + rad < OX or cx - rad > OX + S or cy + rad < OY or cy - rad > OY + S: continue
            for q in LP.plan(s, RV=RVW, roads=roads(W), world=W):
                if not inside((q['pos'][0] / 1000, q['pos'][1] / 1000), box): continue
                p = loc(q['pos']); place['life'].append(dict(q, pos=[round(p[0], 2), round(p[1], 2)]))
    # ---- reeds: clumps along the water's edge where it is not dry sand, off settlements and roads
    mb.begin('reed', 'none')
    if RV:
        RR_ = random.Random(seed_of('reeds', tid))
        for rid, pts, ws in RV:
            info = RV.info(rid)
            for i in range(len(pts) - 1):
                a, b = pts[i], pts[i + 1]
                if not (x0 - 0.1 < a[0] < x1 + 0.1 and y0 - 0.1 < a[1] < y1 + 0.1): continue
                fade = info['fade'][i]
                if fade < 0.5 or ws[i] < 2: continue
                dx, dy = b[0] - a[0], b[1] - a[1]; L_ = math.hypot(dx, dy) or 1; nx_, ny_ = -dy / L_, dx / L_
                for side in (-1, 1):
                    for q in range(6):
                        u = RR_.random(); off = ws[i] / 2 + RR_.uniform(-2.0, 6.0)
                        px_ = (a[0] + dx * u) * 1000 + side * nx_ * off; py_ = (a[1] + dy * u) * 1000 + side * ny_ * off
                        lx, ly = px_ - OX, py_ - OY; sz = RR_.uniform(0.7, 1.3); rot = RR_.uniform(0, 6.283)
                        if not (0 <= lx < S and 0 <= ly < S): continue
                        if WS.noise2(px_ / 45.0, py_ / 45.0, 77) < 0.0: continue             # reed beds come and go along the bank
                        if gweights(px_ / 1000, py_ / 1000).get('sand', 0.0) > 0.5: continue
                        if RV.banks(px_ / 1000, py_ / 1000)[0] < -2.0: continue            # not out in another river
                        if any(math.hypot(lx - st['pos'][0], ly - st['pos'][1]) < st['radius'] for st in place['settlements']): continue
                        if RD and road_dist_m(px_ / 1000, py_ / 1000, RD) < 6: continue
                        reed_clump(mb, lx, ly, sz, rot, RR_); place['reeds'].append([round(lx, 1), round(ly, 1), round(sz, 2)])
    # ---- fields: blocks of plots beside villages and in the open, off rivers, roads and settlements
    def open_ground(x, y, pad=0.0):
        if not (5 < x < S - 5 and 5 < y < S - 5): return False
        wx, wy = (x + OX) / 1000, (y + OY) / 1000
        if RV:
            d, w = river_at(wx, wy, RV)
            if d * 1000 < w / 2 + 60: return False
        if RD and road_dist_m(wx, wy, RD) < 12: return False
        return not any(math.hypot(x - st['pos'][0], y - st['pos'][1]) < st['radius'] + pad or
                       (st['kind'] in WALLED and max(abs(x - st['pos'][0]), abs(y - st['pos'][1])) < st['radius'] * 0.82 + 30 + pad) for st in place['settlements'])
    # how much of the land is under fields / trees here: the blended biomes (so both follow the wandering borders)
    def share(lx, ly, what):
        return sum(BIOMES[k_][what] * w_ for k_, w_ in bwt(x0 + lx / 1000.0, y0 + ly / 1000.0).items())
    near_b = [BIOMES[biome_grid_[(int(t['x']) + dx, int(t['y']) + dy)]] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if (int(t['x']) + dx, int(t['y']) + dy) in biome_grid_] or [B]
    fmax = max(b_['fields'] for b_ in near_b)
    villages = [st for st in place['settlements'] if st['kind'] not in WALLED and share(st['pos'][0], st['pos'][1], 'fields') > 0.04]
    nblock = int((S / 1000.0) ** 2 * 14 * fmax) + 3 * len(villages); mb.begin('field', 'none')
    for k in range(nblock):
        if k < 3 * len(villages):
            st = villages[k // 3]; a0 = R.uniform(0, 6.28); dd = st['radius'] + R.uniform(60, 200); bx, by = st['pos'][0] + dd * math.cos(a0), st['pos'][1] + dd * math.sin(a0)
        else:
            bx, by = R.uniform(0, S), R.uniform(0, S)
            if R.random() * fmax >= share(bx, by, 'fields'): continue
        a = R.uniform(-0.25, 0.25) + R.choice([0, 1.5708]); c, s_ = math.cos(a), math.sin(a)
        pw, pd = R.uniform(35, 70), R.uniform(25, 50); nx_, ny_ = R.randint(2, 5), R.randint(2, 4); gap = 2.5; nf0 = len(place['fields'])
        for i in range(nx_):
            for j in range(ny_):
                lx = (i - (nx_ - 1) / 2) * (pw + gap); ly = (j - (ny_ - 1) / 2) * (pd + gap); cx = bx + lx * c - ly * s_; cy = by + lx * s_ + ly * c
                if not all(open_ground(cx + qx * c - qy * s_, cy + qx * s_ + qy * c, 15) for qx in (-pw / 2, pw / 2) for qy in (-pd / 2, pd / 2)): continue
                if any(math.hypot(cx - fl['pos'][0], cy - fl['pos'][1]) < 0.5 * (max(pw, pd) + max(fl['size'])) for fl in place['fields'][:nf0]): continue   # no plots on other blocks
                vs, fs, q = [], [], 4                                                  # 4x4 grid so the plot follows the ground
                for jj in range(q + 1):
                    for ii in range(q + 1):
                        px, py = (ii / q - 0.5) * pw, (jj / q - 0.5) * pd; vs.append((cx + px * c - py * s_, cy + px * s_ + py * c, 0.12))
                for jj in range(q):
                    for ii in range(q): a_ = jj * (q + 1) + ii; fs.append((a_, a_ + 1, a_ + q + 2, a_ + q + 1))
                mb.add('crop', vs, fs, tint=R.random()); place['fields'].append(dict(pos=[round(cx, 1), round(cy, 1)], size=[round(pw), round(pd)], rot=round(a, 3)))
    # ---- trees by biome density; none in rivers, on roads, in fields or inside settlements
    #      candidates at the highest density around, kept by the local blended density; a grove noise thins them
    #      into groves and clearings (strongest in the mixed belts between biomes); a belt of trees along rivers
    RIP = 420.0 if RV else 0.0
    dmax = max(b_['trees'] for b_ in near_b) + RIP
    ntree = int((S / 1000.0) ** 2 * dmax * float(E('TREE_K', '1.0')))
    for k in range(ntree):
        tx, ty = R.uniform(0, S), R.uniform(0, S); wx, wy = (tx + OX) / 1000, (ty + OY) / 1000; keep = R.random()
        dens = share(tx, ty, 'trees'); big = dens > 500
        if not big: dens *= 0.7
        if RV:
            bk = RV.banks(wx, wy)
            if bk:
                if bk[0] < 8 or (bk[2] < 0.6 and bk[0] < 0.6 * bk[1]): continue             # not in the water nor on a dry sand bed
                dens += RIP * (1.0 - WS.smooth((bk[0] - 25.0) / 90.0)) * (1.0 - gweights(wx, wy).get('sand', 0.0)) * WS.smooth(bk[2] / 0.5)
        p_ = dens / dmax; grove = 0.5 + 0.5 * WS.fbm2(wx * 7.0, wy * 7.0, 333, 2) * 2.2
        grove = min(1.0, max(0.0, grove)); p_ = min(1.0, max(0.0, p_ * (0.3 + 1.1 * grove) + (grove - 0.5) * 3.2 * p_ * (1 - p_)))
        if keep >= p_: continue
        if any(math.hypot(tx - st['pos'][0], ty - st['pos'][1]) < st['radius'] * 0.9 or
               (st['kind'] in WALLED and max(abs(tx - st['pos'][0]), abs(ty - st['pos'][1])) < st['radius'] * 0.82 + 15) for st in place['settlements']): continue
        if RD and road_dist_m(wx, wy, RD) < 9: continue
        if any(abs(tx - fl['pos'][0]) < fl['size'][0] * 0.6 and abs(ty - fl['pos'][1]) < fl['size'][0] * 0.6 for fl in place['fields']): continue
        mb.trees.append((tx, ty, R.uniform(1.2, 2.3) if big else R.uniform(0.9, 1.9), R.random(), R.random()))
    obs = mb.build(M) if mb.d else {}
    if 'river' in obs and len(river_shore) == len(obs['river'].data.vertices):
        at = obs['river'].data.attributes.new('shore', 'FLOAT', 'POINT'); at.data.foreach_set('value', river_shore)
    for k_, o in obs.items():                                                        # set the built things onto the ground (a level house:
        if k_ == 'river': continue                                                     # all its corners on one height, city.level_on)
        mesh = o.data; co = [0.0] * (len(mesh.vertices) * 3); mesh.vertices.foreach_get('co', co); lv = mb.lv.get(k_) or []
        for q in range(0, len(co), 3):
            L_ = lv[q // 3] if q // 3 < len(lv) else None
            co[q + 2] += hz(co[q], co[q + 1]) if L_ is None else L_
        mesh.vertices.foreach_set('co', co); mesh.update()
    trees = [tr for tr in mb.trees if 0 <= tr[0] < S and 0 <= tr[1] < S]           # (city.lots may plant trees: keep the tile's own)
    lib = RL.tree_lib(); nmod = len(lib) - 1
    for (tx, ty, ts, r1, r2) in trees:
        tr = dict(pos=[round(tx, 1), round(ty, 1)], z=round(hz(tx, ty), 2), size=round(ts, 2), model=int(r1 * nmod) % nmod, rot=round(r2 * 6.283, 2)); place['trees'].append(tr)
        RL.put_tree(tx, ty, 0.62 * ts, tr['model'], tr['rot'], z=tr['z'] - 0.1)
    for b_ in place['buildings']:                                                 # ground height, and the turn for the engine
        p_ = b_.get('pos') or [(b_['box'][0] + b_['box'][2]) / 2, (b_['box'][1] + b_['box'][3]) / 2]; b_['z'] = round(hz(p_[0], p_[1]), 2)
        if 'rot' in b_: b_['yaw_deg'] = unity_yaw_deg(b_['rot'])
    for fl in place['fields']: fl['z'] = round(hz(fl['pos'][0], fl['pos'][1]), 2)
    for q in place['life']: q['z'] = round(hz(q['pos'][0], q['pos'][1]), 2)
    for tr in place['trees']: tr['yaw_deg'] = unity_yaw_deg(tr['rot'])
    return dict(W=W, t=t, box=box, biome=biome_key_, S=S, ter=ter, place=place, hz=hz, edges=edges, grid_m=step, mb=mb, obs=obs, river_shore=river_shore,
                grid=(v, n), ground_layers=ground_layers, origin=(OX, OY))

def render(tid, out, B):
    import bpy, mathutils
    import lib_scene as L, real as RL
    S, hz = B['S'], B['hz']
    sc = L.setup_cycles(spp=int(E('SPP', '32')), w=1024, h=1024)
    RL.sky_hdri(az=235, strength=1.0)
    d = bpy.data.lights.new('Sun', 'SUN'); d.energy = 5.0; d.angle = math.radians(1.5); o = bpy.data.objects.new('Sun', d); sc.collection.objects.link(o)
    el, az = math.radians(42), math.radians(225); vv = mathutils.Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el))); o.rotation_euler = vv.to_track_quat('Z', 'Y').to_euler()
    sc.view_settings.look = 'AgX - Medium High Contrast'
    cam = L.camera((S / 2, S / 2, 3000), (S / 2, S / 2, 0), lens=50); cam.data.type = 'ORTHO'; cam.data.ortho_scale = S; cam.data.clip_end = 10000
    sc.render.filepath = os.path.join(out, tid + '_map.jpg'); bpy.ops.render.render(write_still=True)
    if E('VIEW', '1') == '0': return                                                # VIEW=0: top-down picture only (quick local checks)
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    pts = [b['pos'] for b in B['place']['buildings'] if 'pos' in b] + [[(b['box'][0] + b['box'][2]) / 2, (b['box'][1] + b['box'][3]) / 2] for b in B['place']['buildings'] if 'box' in b]
    pts = [p for p in pts if 0 <= p[0] <= S and 0 <= p[1] <= S]
    tx, ty = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)) if pts else (S * 0.55, S * 0.6)
    cx, cy = max(0, tx - S * 0.35), max(0, ty - S * 0.45)
    L.camera((cx, cy, hz(cx, cy) + 90), (tx, ty, hz(tx, ty) + 3), lens=30); sc.camera.data.clip_end = 20000
    sc.render.filepath = os.path.join(out, tid + '_view.jpg'); bpy.ops.render.render(write_still=True)

def export(tid, out, B):
    """<id>_terrain.glb (tile_export.export_terrain): the ground grid with its PBR layers (terrain_layers)."""
    import tile_export as TX
    (v, n), (layers, macro) = B['grid'], B['ground_layers']; path = os.path.join(out, tid + '_terrain.glb')
    TX.export_terrain(path, v, n, layers, macro, origin=B['origin'], extras=dict(tile=tid, axes=ROTATION_RULE['glb'], size_m=B['S'], grid_m=B['grid_m'],
                      content='ground grid; one primitive per PBR ground layer, later ones blended over (COLOR_0 alpha)'))
    return path

def export_static(tid, out, B):
    """<id>_static.glb and <id>_collision.glb from the built meshes (tile_export.py); returns a summary for the info line."""
    import bmesh, numpy as np
    import tile_export as TX
    mb, obs = B['mb'], B['obs']; data = {}; raw = {}
    for k_, (v_, f_, t_) in mb.d.items():
        raw[k_] = np.array(v_, dtype=np.float64)                                   # as built, before being set on the ground
        if k_ in obs:                                                              # the final corners, set onto the ground
            co = np.zeros(len(obs[k_].data.vertices) * 3); obs[k_].data.vertices.foreach_get('co', co); V = co.reshape(-1, 3)
        else: V = raw[k_]
        data[k_] = (V, f_, t_)
    def hull(P):                                                                   # convex hull (Blender bmesh): (points, triangles)
        bm = bmesh.new()
        try:
            vs = [bm.verts.new(p) for p in P.tolist()]; r = bmesh.ops.convex_hull(bm, input=vs)
            fs = [g for g in r['geom'] if isinstance(g, bmesh.types.BMFace)]
            if len(fs) < 4: return None
            bm.verts.index_update(); ix = {}; pts = []
            for f in fs:
                for v in f.verts:
                    if v.index not in ix: ix[v.index] = len(pts); pts.append(tuple(v.co))
            T = [(ix[f.verts[0].index], ix[f.verts[k].index], ix[f.verts[k + 1].index]) for f in fs for k in range(1, len(f.verts) - 1)]
            return np.array(pts), np.array(T, dtype=np.int64)
        finally: bm.free()
    ex = dict(tile=tid, axes=ROTATION_RULE['glb'], rotation_rule=ROTATION_RULE, size_m=B['S'])
    sp = os.path.join(out, tid + '_static.glb'); cp = os.path.join(out, tid + '_collision.glb')
    st = TX.export_static(sp, data, mb.tags, mb.parts, dict(ex, content='static meshes: node <group>_<material> (merged) and <group>_<material>_sharedNNN (one shape placed '
                          'by EXT_mesh_gpu_instancing), colour = base colour texture (shared PBR sets, ../textures/) x baseColorFactor x COLOR_0', textures=TX.TEX_URI),
                          shore=B['river_shore'], raw=raw, origin=B['origin'])
    co = TX.export_collision(cp, TX.colliders(data, mb.tags, mb.parts, hull), dict(ex, content='colliders: boxes per house, convex hulls of walls, gate and palace pieces; ground = terrain mesh'))
    return dict(static=st, collision=co, static_mb=round(os.path.getsize(sp) / 1e6, 2), collision_mb=round(os.path.getsize(cp) / 1e6, 2))

if __name__ == '__main__':
    tid = sys.argv[-1]; t0 = time.time(); out = os.path.join(ROOT, 'out', 'world', tid); os.makedirs(out, exist_ok=True)
    if E('PBR_TEXTURES', '1') != '0':                                             # PBR_TEXTURES=0: the farm makes them once (world.yml job "textures")
        import pbr_lib; tt = time.time(); pbr_lib.ensure(os.path.join(ROOT, 'out', 'world', 'textures')); print('PBR textures %.0f s' % (time.time() - tt), flush=True)
    B = build(tid); t = B['t']; P = B['place']
    glb = export(tid, out, B); t1 = time.time(); SX = export_static(tid, out, B); print('static export %.1f s' % (time.time() - t1), json.dumps(SX), flush=True)
    files = dict(terrain=tid + '_terrain.glb', static=tid + '_static.glb', collision=tid + '_collision.glb')
    json.dump(dict(tile=tid, bbox_km=B['box'], biome=B['biome'], size_m=B['S'], grid_m=B['grid_m'], axes=ROTATION_RULE, files=files, edges=B['edges'], **P), open(os.path.join(out, tid + '_placements.json'), 'w'))
    if E('RENDER', '1') != '0': render(tid, out, B)                               # RENDER=0: no pictures (quick local checks of the files)
    info = dict(tile=tid, x=t.get('x'), y=t.get('y'), map=t.get('map'), region=t.get('region'), biome=B['biome'], biome_name=t.get('biome'), bbox_km=B['box'],
                trees=len(P['trees']), buildings=len(P['buildings']), fields=len(P['fields']), roads=[r_['id'] for r_ in P['roads']], markers=len(P['markers']),
                settlements=[s['name'] for s in P['settlements'] if s['items_here']], glb_mb=round(os.path.getsize(glb) / 1e6, 2), static_mb=SX['static_mb'], collision_mb=SX['collision_mb'],
                static_meshes=len(SX['static']), static_triangles=sum(v['triangles'] for v in SX['static'].values()),
                colliders=sum(v['hulls'] for v in SX['collision'].values()), seconds=round(time.time() - t0))
    json.dump(info, open(os.path.join(out, tid + '.json'), 'w'), indent=1)
    print('TILE OK', json.dumps(info), flush=True)
    sys.stdout.flush(); os._exit(0)
