"""Where the street-life props and animals go (pure Python, no Blender): reads the rules of game/world/life.json and the
layout of a settlement from tile_build.settlement_plan(), and returns placements

    [{'id', 'type' ('prop' | 'animal'), 'pos' [x_m, y_m] world metres, 'rot' radians, 'yaw_deg', 'zone', 'set', 'clip'?}]

Rotation as in tile_build.ROTATION_RULE: rot is counter-clockwise seen from above, rot 0 = the front (the open side of a
stall, the head of an animal, the pole of a cart) faces SOUTH, forward(rot) = (sin rot, -cos rot); yaw_deg is the Unity
yaw for a prefab whose front faces +Z (tile_build.unity_yaw_deg).  Props and animals are made with their front towards
local -Y (pipeline/props.py, pipeline/animals.py), the same convention as city.py's houses.

How it works.  A zone (house fronts, courtyards, market street, well squares, gates, field edges, river banks, school of
arms, village huts) gives ANCHORS: a point, a facing and a band the things must stay in.  At each anchor a SET is
drawn by weight (a vignette: a cot, a stool and a water pot; a tethered cow with its fodder trough; a cart with its two
bullocks ...), and each member of the set is put at its offset from the anchor (along, out).  Everything is seeded from
the settlement id, the zone and the anchor number (tile_build.seed_of), so every tile job gets the same answer, and a
thing belongs to the tile that holds its position (tile_build.anchor rule).  Then the KEEP-CLEAR rules drop anything
that would stand on a road (the world road polylines, their half width plus a margin), in a gate passage or its
approach, in the middle lane of a street between two blocks, on the palace, in river water, on a hut, on ground kept
clear for a set piece, or on another placed thing (oriented boxes from the library footprints).

    import tile_build as TB, life_plan as LP
    W = TB.load_world(); RV = TB.rivers(W); s = <a settlement of TB.all_settlements(W)>
    placed = LP.plan(s, RV=RV, roads=TB.roads(W), world=W)

tests/test_life.py checks the rules file and that nothing blocks roads, gates or street lanes."""
import json, math, os, random, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
sys.path.insert(0, ROOT)
import tile_build as TB

LIFE = os.path.join(REPO, 'game', 'world', 'life.json')
VILLAGES = ('village', 'ghat_village', 'forest_village', 'ashrama', 'hamlet')

def load_rules(path=None):
    return json.load(open(path or LIFE, encoding='utf-8'))

# ================================================================ small geometry
def fwd(rot): return (math.sin(rot), -math.cos(rot))
def side_axis(rot): return (math.cos(rot), math.sin(rot))                     # the thing's local +X in the world
def rot_facing(nx, ny): return math.atan2(nx, -ny)                             # rot whose forward() is (nx, ny)

def obb(entry, pos, rot):
    """Corners of the footprint box of a library entry placed at pos with rot (local box x0, y0, x1, y1; local -Y is
    the front, so a local point (x, y) goes to pos + x * side_axis(rot) - y * fwd(rot))."""
    x0, y0, x1, y1 = entry['box']; sx, sy = side_axis(rot); fx, fy = fwd(rot)
    return [(pos[0] + x * sx - y * fx, pos[1] + x * sy - y * fy) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]

def _proj(poly, ax):
    v = [p[0] * ax[0] + p[1] * ax[1] for p in poly]; return min(v), max(v)

def polys_overlap(a, b, pad=0.0):
    """Separating-axis test of two convex polygons (pad metres of extra gap wanted)."""
    for poly in (a, b):
        for i in range(len(poly)):
            p, q = poly[i], poly[(i + 1) % len(poly)]; ex, ey = q[0] - p[0], q[1] - p[1]; L = math.hypot(ex, ey)
            if L < 1e-9: continue
            ax = (-ey / L, ex / L); a0, a1 = _proj(a, ax); b0, b1 = _proj(b, ax)
            if a1 + pad <= b0 or b1 + pad <= a0: return False
    return True

def poly_seg_dist(poly, a, b):
    """Smallest distance from a polygon (its corners and edges) to the segment a-b (0 if they cross)."""
    def sd(p, s0, s1): return TB.seg_dist(p[0], p[1], s0[0], s0[1], s1[0], s1[1])
    def cross(p1, p2, p3, p4):
        def o(a_, b_, c_): return (b_[0] - a_[0]) * (c_[1] - a_[1]) - (b_[1] - a_[1]) * (c_[0] - a_[0])
        return o(p1, p2, p3) * o(p1, p2, p4) < 0 and o(p3, p4, p1) * o(p3, p4, p2) < 0
    d = min(sd(p, a, b) for p in poly)
    for i in range(len(poly)):
        p, q = poly[i], poly[(i + 1) % len(poly)]
        if cross(p, q, a, b): return 0.0
        d = min(d, sd(a, p, q), sd(b, p, q))
    return d

def rect_poly(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]

# ================================================================ settlement pieces
def lots_of(items): return [it[1] for it in items if it[0] == 'lot']

def avenue(s, items):
    """(x west edge, x east edge) of the main north-south street of a walled town (the column of blocks left out)."""
    cx = s['pos_km'][0] * 1000.0; L = lots_of(items)
    west = [b[2] for b in L if (b[0] + b[2]) / 2 < cx]; east = [b[0] for b in L if (b[0] + b[2]) / 2 > cx]
    if not west or not east: return None
    return max(west), min(east)

def street_lanes(items, street=9.0, lane=4.6):
    """The middle lanes of the streets between neighbouring blocks: [polygon] (lane metres wide, kept free)."""
    L = lots_of(items); out = []
    xs = sorted(set(round(b[0], 3) for b in L)); ys = sorted(set(round(b[1], 3) for b in L))
    by = {}
    for b in L: by[(round(b[0], 3), round(b[1], 3))] = b
    for b in L:
        k = (round(b[0], 3), round(b[1], 3))
        for nb in L:                                                              # block to the east / north, a street apart
            if abs(nb[0] - b[2] - street) < 0.5 and abs(nb[1] - b[1]) < 0.5:
                m = (b[2] + nb[0]) / 2; out.append(rect_poly(m - lane / 2, b[1], m + lane / 2, b[3]))
            if abs(nb[1] - b[3] - street) < 0.5 and abs(nb[0] - b[0]) < 0.5:
                m = (b[3] + nb[1]) / 2; out.append(rect_poly(b[0], m - lane / 2, b[2], m + lane / 2))
    return out

def gate_zones(items, K):
    """Kept-clear boxes of every gate: the passage and the street inside, the approach outside (polygons)."""
    out = []
    for it in items:
        if it[0] != 'gate': continue
        (gx, gy), rot = it[1], it[2]; fx, fy = fwd(rot); sx, sy = side_axis(rot); h = K['gate_half_m']
        a, b = -K['gate_inside_m'], K['gate_outside_m']
        out.append([(gx + fx * a + sx * -h, gy + fy * a + sy * -h), (gx + fx * b + sx * -h, gy + fy * b + sy * -h),
                    (gx + fx * b + sx * h, gy + fy * b + sy * h), (gx + fx * a + sx * h, gy + fy * a + sy * h)])
        gh = TB.GATE_HALF_M + 1.0; d = TB.WALL_BASE_M / 2 + 1.0                            # the gatehouse itself
        out.append([(gx + fx * -d + sx * -gh, gy + fy * -d + sy * -gh), (gx + fx * d + sx * -gh, gy + fy * d + sy * -gh),
                    (gx + fx * d + sx * gh, gy + fy * d + sy * gh), (gx + fx * -d + sx * gh, gy + fy * -d + sy * gh)])
    return out

def wall_zones(items, pad=1.0):
    out = []
    for it in items:
        if it[0] != 'wall': continue
        (ax, ay), (bx, by) = it[1], it[2]; L = math.hypot(bx - ax, by - ay) or 1; nx, ny = -(by - ay) / L, (bx - ax) / L; h = TB.WALL_BASE_M / 2 + pad
        out.append([(ax + nx * h, ay + ny * h), (bx + nx * h, by + ny * h), (bx - nx * h, by - ny * h), (ax - nx * h, ay - ny * h)])
    for it in items:
        if it[0] == 'tower': x, y = it[1]; w = it[3] / 2 + pad; out.append(rect_poly(x - w, y - w, x + w, y + w))
    return out

def building_zones(items):
    """Huts, round huts, tents, the palace and street trees as polygons (things must not stand in them)."""
    out = []
    for it in items:
        k = it[0]
        if k == 'hut':
            (x, y), rot, w, d = it[1], it[2], it[3], it[4]; e = dict(box=[-w / 2 - 0.5, -d / 2 - 0.9, w / 2 + 0.5, d / 2 + 0.5]); out.append(obb(e, (x, y), rot))
        elif k == 'round_hut':
            (x, y), r = it[1], it[2] + 0.7; out.append([(x + r * math.cos(a * math.pi / 4), y + r * math.sin(a * math.pi / 4)) for a in range(8)])
        elif k == 'tent':
            (x, y), rot = it[1], it[2]; out.append(obb(dict(box=[-2.5, -2.0, 2.5, 2.0]), (x, y), rot))
        elif k == 'palace':
            (x, y) = it[1]; out.append(rect_poly(x - 82, y - 70, x + 82, y + 66))
        elif k == 'tree':                                                          # shade trees of the main street (their trunks)
            (x, y) = it[1]; out.append(rect_poly(x - 0.9, y - 0.9, x + 0.9, y + 0.9))
    return out

# ================================================================ anchors of each zone: (x, y, facing rot, band) ...
def _edges(b):
    """The four street edges of a block with the outward normal: [(p0, p1, (nx, ny))]."""
    x0, y0, x1, y1 = b
    return [((x0, y0), (x1, y0), (0.0, -1.0)), ((x1, y0), (x1, y1), (1.0, 0.0)), ((x1, y1), (x0, y1), (0.0, 1.0)), ((x0, y1), (x0, y0), (-1.0, 0.0))]

def anchors_house_front(s, items, Z, R):
    out = []
    for b in lots_of(items):
        for (p0, p1, n) in _edges(b):
            L = math.dist(p0, p1); u = ((p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L); d = Z['corner_skip_m'] + R.uniform(0, Z['spacing_m'])
            while d < L - Z['corner_skip_m']:
                out.append(((p0[0] + u[0] * d, p0[1] + u[1] * d), rot_facing(*n), ('edge', b, n))); d += Z['spacing_m'] * R.uniform(0.8, 1.25)
    return out

def anchors_courtyard(s, items, Z, R):
    out = []; inset = (Z['band_m'][0] + Z['band_m'][1]) / 2
    for b in lots_of(items):
        for (p0, p1, n) in _edges(b):
            if (b[2] - b[0] if n[0] else b[3] - b[1]) < TB.LOT_COURT_MIN_M: continue   # a narrow block of shop-houses back to back: no courtyard
            L = math.dist(p0, p1); u = ((p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L); d = Z['corner_skip_m'] + R.uniform(0, Z['spacing_m'])
            while d < L - Z['corner_skip_m']:
                x, y = p0[0] + u[0] * d - n[0] * inset, p0[1] + u[1] * d - n[1] * inset
                out.append(((x, y), rot_facing(-n[0], -n[1]), ('court', b, n))); d += Z['spacing_m'] * R.uniform(0.8, 1.25)
    return out

def _market_span(s, items, Z):
    cy = s['pos_km'][1] * 1000.0; pal = [it[1] for it in items if it[0] == 'palace']; L = Z['length_m']
    y1 = (pal[0][1] - 80.0) if pal else cy + L / 2
    return y1 - L, y1

def anchors_market(s, items, Z, R):
    """The bazaar in the main street: a row of stalls in front of the shops on each side (facing the middle), hawkers on
    mats, resting carts and stray cattle a little further out (facing the middle), and two rows of stalls back to back
    down the middle where no road runs (the road and its margin are kept clear by the keep-clear rules)."""
    av = avenue(s, items)
    if not av: return []
    w, e = av; m = (w + e) / 2; y0, y1 = _market_span(s, items, Z); out = []
    rows = [(w + Z['setback_m'], (1.0, 0.0)), (e - Z['setback_m'], (-1.0, 0.0))]
    if Z.get('centre_row_m') is not None: rows += [(m - Z['centre_row_m'], (-1.0, 0.0)), (m + Z['centre_row_m'], (1.0, 0.0))]
    for x, face in rows:
        y = y0 + R.uniform(0, 2)
        while y < y1:
            out.append(((x, y), rot_facing(*face), ('market', x, face))); y += Z['spacing_m'] * R.uniform(0.95, 1.2)
    if Z.get('hawker_row_m') and Z.get('hawker_sets'):                          # hawkers on mats, resting carts: facing the middle of the street
        for x, face in ((w + Z['hawker_row_m'], (1.0, 0.0)), (e - Z['hawker_row_m'], (-1.0, 0.0))):
            y = y0 + R.uniform(0, 4)
            while y < y1:
                out.append(((x + R.uniform(-0.3, 0.3), y), rot_facing(*face) + R.uniform(-0.15, 0.15), ('hawker', x, face))); y += Z.get('hawker_spacing_m', 8.0) * R.uniform(0.8, 1.4)
    return out

def anchors_well_square(s, items, Z, R):
    kind = str(s.get('kind')); cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0
    if kind in VILLAGES:
        return [((cx - 9.0, cy - 7.0), R.uniform(0, 6.283), ('village_centre',))]
    av = avenue(s, items)
    if not av: return []
    w, e = av; y0, y1 = _market_span(s, items, Z); out = []; n = Z['count'].get(kind, 1); half = TB.settlement_radius_m(s) * 0.82
    ys = [y0 - Z['first_m'], (y0 + y1) / 2 - 30.0] + [y0 - Z['first_m'] - Z['step_m'] * (i + 1) for i in range(n)] + [y1 - 25.0, y0 + 25.0]
    ys = [y for y in ys if y > cy - half + 45]                                  # candidates in order; plan() keeps the first 'count' that fit
    for i, y in enumerate(ys):                                                 # facing along the street, the trough and shrine on the shop side
        left = i % 2 == 0; x = (w + Z['setback_m']) if left else (e - Z['setback_m'])
        out.append(((x, y), rot_facing(0.0, 1.0 if left else -1.0), ('square',)))
    return out

def anchors_gate(s, items, Z, R):
    out = []
    for it in items:
        if it[0] != 'gate': continue
        (gx, gy), rot = it[1], it[2]; fx, fy = fwd(rot); sx, sy = side_axis(rot)
        for k in range(Z['per_gate']):
            side = 1 if k % 2 == 0 else -1; lat = side * R.uniform(*Z['lateral_m']); out_ = R.uniform(*Z['out_m'])
            x, y = gx + fx * out_ + sx * lat, gy + fy * out_ + sy * lat
            out.append(((x, y), rot_facing(-side * sx, -side * sy), ('gate', it)))           # facing the road
    return out

def anchors_field_edge(s, items, Z, R):
    kind = str(s.get('kind')); cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; out = []
    if kind in TB.WALLED:
        half = TB.settlement_radius_m(s) * 0.82
        for k in range(4):
            a, b = [(cx - half, cy - half), (cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half)][k], [(cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half), (cx - half, cy - half)][k]
            L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (u[1], -u[0]); d = R.uniform(10, Z['spacing_m'])
            while d < L:
                off = R.uniform(*Z['out_m']); out.append(((a[0] + u[0] * d + n[0] * off, a[1] + u[1] * d + n[1] * off), R.uniform(0, 6.283), ('field',))); d += Z['spacing_m'] * R.uniform(0.8, 1.3)
    else:
        rad = TB.settlement_radius_m(s); m = max(4, int(2 * math.pi * (rad + 20) / Z['spacing_m']))
        for i in range(m):
            a = 2 * math.pi * (i + R.uniform(-0.3, 0.3)) / m; d = rad + R.uniform(*Z['out_m']); out.append(((cx + d * math.cos(a), cy + d * math.sin(a)), R.uniform(0, 6.283), ('field',)))
    return out

def anchors_river_bank(s, items, Z, R, RV):
    if not RV: return []
    cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; reach = TB.settlement_radius_m(s) + Z['reach_m']; out = []
    for rv in RV:
        rid, pts, ws = rv[0], rv[1], rv[2]
        for i in range(len(pts) - 1):
            a, b = (pts[i][0] * 1000, pts[i][1] * 1000), (pts[i + 1][0] * 1000, pts[i + 1][1] * 1000); L = math.dist(a, b)
            if L < 1e-6 or TB.seg_dist(cx, cy, a[0], a[1], b[0], b[1]) > reach: continue
            u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L); n = (-u[1], u[0]); d = R.uniform(0, Z['spacing_m'])
            while d < L:
                p = (a[0] + u[0] * d, a[1] + u[1] * d)
                if math.dist(p, (cx, cy)) < reach:
                    w = ws[i] + (ws[i + 1] - ws[i]) * d / L
                    for sd in (1, -1):
                        off = w / 2 + R.uniform(*Z['bank_m']); q = (p[0] + n[0] * sd * off, p[1] + n[1] * sd * off)
                        out.append((q, rot_facing(-n[0] * sd, -n[1] * sd), ('bank',)))
                d += Z['spacing_m'] * R.uniform(0.8, 1.3)
    return out

def anchors_school(s, items, Z, R, pois):
    out = []; cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; rad = TB.settlement_radius_m(s)
    for pid, px, py, pr in pois or []:
        if pid != Z['poi'] or math.hypot(px - cx, py - cy) > rad: continue
        m = Z['count']
        for i in range(m):
            a = 2 * math.pi * i / m + R.uniform(-0.1, 0.1); r = pr * R.uniform(*Z['ring']); x, y = px + r * math.cos(a), py + r * math.sin(a)
            out.append(((x, y), rot_facing(px - x, py - y) if True else 0.0, ('school', i)))
    return out

def anchors_village(s, items, Z, R):
    out = []
    for it in items:
        if it[0] == 'hut':
            (x, y), rot, w, d = it[1], it[2], it[3], it[4]; fx, fy = fwd(rot); o = d / 2 + Z['out_m']
            out.append(((x + fx * o, y + fy * o), rot, ('hut',)))
        elif it[0] == 'round_hut':
            (x, y), r = it[1], it[2]; a = R.uniform(0, 6.283); o = r + Z['out_m'] + 0.6
            out.append(((x + o * math.cos(a), y + o * math.sin(a)), rot_facing(math.cos(a), math.sin(a)), ('hut',)))
    return out

# ================================================================ placing sets
def place_set(st, anchor, rot, R, lib):
    """The members of a set at an anchor: [(id, type, pos, rot, clip)]; 'at' = [along, out] metres."""
    sx, sy = side_axis(rot); fx, fy = fwd(rot); out = []
    for m in st['members']:
        if m.get('p', 1.0) < 1.0 and R.random() > m['p']: continue
        a, o = m['at']; j = st.get('jitter_m', 0.15)
        a += R.uniform(-j, j); o += R.uniform(-j, j)
        r = rot + math.radians(m.get('rot', 0.0) + R.uniform(-1, 1) * m.get('rot_jitter', 8.0))
        pos = (anchor[0] + sx * a + fx * o, anchor[1] + sy * a + fy * o)
        out.append(dict(id=m['id'], type=lib[m['id']]['type'], pos=pos, rot=r, clip=m.get('clip')))
    return out

def in_band(poly, ctx, Z):
    """House fronts and courtyards: every corner within the zone's band from the block edge (out = towards the street)."""
    if not ctx or ctx[0] not in ('edge', 'court'): return True
    _, b, n = ctx; lo, hi = Z['band_m']
    for (x, y) in poly:
        if n[0]: o = (x - (b[2] if n[0] > 0 else b[0])) * n[0]
        else: o = (y - (b[3] if n[1] > 0 else b[1])) * n[1]
        if ctx[0] == 'edge' and not (lo <= o <= hi): return False
        if ctx[0] == 'court' and not (-hi <= o <= -lo): return False
        along = y if n[0] else x; a0, a1 = (b[1], b[3]) if n[0] else (b[0], b[2])
        if not (a0 + Z['end_m'] <= along <= a1 - Z['end_m']): return False
    return True

def keep_clear(s, items, rules, RV=(), roads=None, clear=None):
    """The things nothing may stand on: dict of polygon lists and road segments (shared with tests/test_life.py)."""
    K = rules['keep_clear']; cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; reach = TB.settlement_radius_m(s) + 400
    segs = []
    for rd in roads or []:
        pts = rd[1]; half = rd[2] / 2 + K['road_margin_m']
        for a, b in zip(pts, pts[1:]):
            a_, b_ = (a[0] * 1000, a[1] * 1000), (b[0] * 1000, b[1] * 1000)
            if TB.seg_dist(cx, cy, a_[0], a_[1], b_[0], b_[1]) < reach: segs.append((a_, b_, half))
    cl = [c for c in (TB.clear_spots() if clear is None else clear) if math.hypot(c[0] - cx, c[1] - cy) < reach + c[2]]
    return dict(roads=segs, gates=gate_zones(items, K), lanes=street_lanes(items, lane=K['street_lane_m']), walls=wall_zones(items), buildings=building_zones(items), clear=cl)

def blocked(poly, KC, RV, zone, allow_clear=()):
    for a, b, half in KC['roads']:
        if poly_seg_dist(poly, a, b) < half: return 'road'
    for g in KC['gates']:
        if polys_overlap(poly, g): return 'gate'
    for ln in KC['lanes']:
        if polys_overlap(poly, ln): return 'lane'
    for w in KC['walls']:
        if polys_overlap(poly, w): return 'wall'
    for bz in KC['buildings']:
        if polys_overlap(poly, bz, pad=0.2): return 'building'
    for (x, y, r) in KC['clear']:
        if (x, y, r) in allow_clear: continue
        if any(math.hypot(p[0] - x, p[1] - y) < r for p in poly): return 'clear'
    if RV and any(TB.wet_m(p[0], p[1], 1.5, RV) for p in poly): return 'water'
    return None

def _anchor_ok(got, st):
    """A set counts as placed when its first member (the main thing: the well, the stall, the cart) is there."""
    return bool(got) and got[0][0]['id'] == st['members'][0]['id']

def _cells(poly, c=8.0):
    xs = [p[0] for p in poly]; ys = [p[1] for p in poly]
    return [(i, j) for i in range(int(math.floor(min(xs) / c)), int(math.floor(max(xs) / c)) + 1) for j in range(int(math.floor(min(ys) / c)), int(math.floor(max(ys) / c)) + 1)]

ANCHORS = dict(house_front=anchors_house_front, courtyard=anchors_courtyard, market_street=anchors_market, well_square=anchors_well_square,
               gate=anchors_gate, field_edge=anchors_field_edge, village=anchors_village)

def plan(s, items=None, RV=(), roads=None, rules=None, clear=None, pois=None, world=None, zones=None, stats=None):
    """Placements for one settlement (see the module doc).  items: tile_build.settlement_plan(s, RV) if not given;
    roads: tile_build.roads(W); pois: [(poi id, x_m, y_m, clear radius m)] (from world if given)."""
    rules = rules or load_rules(); items = items if items is not None else TB.settlement_plan(s, RV, clear)
    if pois is None and world is not None:
        pois = [(p['id'], p['pos_km'][0] * 1000.0, p['pos_km'][1] * 1000.0, float(p.get('clear_radius_m', TB.CLEAR_M.get(p['id'], 0)) or 0))
                for r in world.get('regions', []) for p in r.get('poi', []) or [] if p.get('pos_km')]
    lib = {**{k: dict(v, type='prop') for k, v in rules['library']['props'].items()}, **{k: dict(v, type='animal') for k, v in rules['library']['animals'].items()}}
    KC = keep_clear(s, items, rules, RV, roads, clear); kind = str(s.get('kind')); sid = s.get('id', 'x')
    dens = rules['density'].get(kind, 0.0); placed = []; grid = {}; stats = stats if stats is not None else {}
    for zid, Z in rules['zones'].items():
        if zones and zid not in zones: continue
        if kind not in Z['settlements'] or dens <= 0: continue
        R = random.Random(TB.seed_of('life', sid, zid, Z.get('seed', 0)))
        if zid == 'river_bank': A = anchors_river_bank(s, items, Z, R, RV)
        elif zid == 'school_of_arms': A = anchors_school(s, items, Z, R, pois)
        else: A = ANCHORS[zid](s, items, Z, R)
        allow = tuple((x, y, r) for pid, x, y, r in (pois or []) if zid == 'school_of_arms' and pid == Z.get('poi'))
        SETS = {k: (list(v.items()), sum(v.values())) for k, v in (('sets', Z['sets']), ('hawker_sets', Z.get('hawker_sets') or Z['sets']))}
        cap = Z['count'].get(kind) if isinstance(Z.get('count'), dict) else None; nset = 0
        for k, (pos, rot, ctx) in enumerate(A):
            if cap is not None and nset >= cap: break
            Ra = random.Random(TB.seed_of('life', sid, zid, k, Z.get('seed', 0)))
            if Ra.random() > Z['fill'] * min(1.0, dens): continue
            sets, tot = SETS['hawker_sets' if ctx and ctx[0] == 'hawker' else 'sets']
            x = Ra.uniform(0, tot); name = sets[-1][0]
            for nm, w in sets:
                x -= w
                if x <= 0: name = nm; break
            got = []; ok = True
            for m in place_set(rules['sets'][name], pos, rot, Ra, lib):
                poly = obb(lib[m['id']], m['pos'], m['rot'])
                why = None if in_band(poly, ctx, Z) else 'band'
                why = why or blocked(poly, KC, RV, zid, allow)
                near = [q for c in _cells(poly) for q in grid.get(c, ())] + ([] if rules['sets'][name].get('together') else [g[1] for g in got])
                why = why or ('overlap' if any(polys_overlap(poly, q, pad=0.05) for q in near) else None)
                if why:
                    stats[why] = stats.get(why, 0) + 1
                    if rules['sets'][name].get('all_or_nothing'): ok = False; break
                    continue
                got.append((m, poly))
            if not ok: continue
            for m, poly in got:
                for c in _cells(poly): grid.setdefault(c, []).append(poly)
                r_ = round(m['rot'] % (2 * math.pi), 3) % round(2 * math.pi, 3)            # (yaw from the rounded turn, so the two agree)
                d = dict(id=m['id'], type=m['type'], pos=[round(m['pos'][0], 2), round(m['pos'][1], 2)], rot=r_,
                         yaw_deg=TB.unity_yaw_deg(r_), zone=zid, set=name)
                if m.get('clip'): d['clip'] = m['clip']
                placed.append(d)
            stats['sets'] = stats.get('sets', 0) + (1 if got else 0); nset += 1 if _anchor_ok(got, rules['sets'][name]) else 0
    return placed

def library_from_catalogues():
    """The library part of life.json from the built catalogues (pipeline/out/props, pipeline/out/animals)."""
    out = dict(props={}, animals={})
    for key, path in (('props', os.path.join(ROOT, 'out', 'props', 'catalogue.json')), ('animals', os.path.join(ROOT, 'out', 'animals', 'catalogue.json'))):
        if not os.path.exists(path): continue
        for e in json.load(open(path))[key]:
            if key == 'props': (x0, y0, _), (x1, y1, _) = e['bounds_m']
            else: x0, y0, x1, y1 = -e['footprint_m'][0] / 2, -e['footprint_m'][1] / 2, e['footprint_m'][0] / 2, e['footprint_m'][1] / 2
            out[key][e['id']] = dict(kind=e.get('kind', 'animal'), box=[round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)], blocks=e.get('blocks', True), lod_tris=e['lod_tris'])
    return out

if __name__ == '__main__':
    W = TB.load_world(); RV = TB.rivers(W); RDS = TB.roads(W); rules = load_rules(); tot = 0
    for s in TB.all_settlements(W):
        if sys.argv[1:] and s['id'] not in sys.argv[1:]: continue
        st = {}; P = plan(s, RV=RV, roads=RDS, world=W, rules=rules, stats=st); tot += len(P)
        by = {}
        for p in P: by[p['zone']] = by.get(p['zone'], 0) + 1
        print('%-16s %-14s %5d things  %s  dropped %s' % (s['id'], s.get('kind'), len(P), by, {k: v for k, v in st.items() if k != 'sets'}))
    print('total', tot)
