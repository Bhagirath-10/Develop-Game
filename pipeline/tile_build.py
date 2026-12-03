"""Builds one 1 km tile of the open world from game/world/regions.json (doc 04, part C3):

    python pipeline/tile_build.py <tile id>          (Blender as a Python module)

Like GTA's streamed map pieces, each tile is made on its own (one GitHub job per tile), but everything that crosses
tile edges is decided from world data, so neighbour tiles fit together:
  * height: one world-wide noise field in world coordinates, hills blended between tile centres, river beds carved
    from features.rivers -> both sides of an edge get the same heights (world_stitch.py checks this)
  * rivers and roads: cut into 10 m pieces along the world polylines; a piece belongs to the tile holding its middle
  * settlements: laid out once from the settlement id (walls, gates, blocks, huts); a thing is built by the tile
    holding its anchor point, so a capital spread over 4 tiles is built in 4 jobs without double houses
  * fields, trees: seeded from the tile id
Outputs in pipeline/out/world/<id>/:
  <id>_terrain.glb      ground mesh (10 m grid)
  <id>_placements.json  trees, buildings, fields, roads, markers (POIs) with positions, for the game engine; edge heights
  <id>_map.jpg          top-down picture (1 px ~ 1 m); world_stitch.py joins them into the world map
  <id>_view.jpg         low flying view
  <id>.json             short info line (counts, time)
Everything is made from fixed seeds, so building a tile again gives the same result."""
import hashlib, json, math, os, random, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
sys.path.insert(0, ROOT)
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

def rivers(W):
    """[(id, [(x_km, y_km), ...], [width_m per segment])]: width grows from source to mouth (width_m: [w0, w1] or one number)."""
    out = []
    for rv in (W.get('features', {}) or {}).get('rivers', []) or W.get('rivers', []) or []:
        pts = [tuple(map(float, p[:2])) for p in (rv.get('points') or rv.get('points_km') or [])]
        if len(pts) < 2: continue
        wm = rv.get('width_m', 100); w0, w1 = (wm, wm) if isinstance(wm, (int, float)) else (float(wm[0]), float(wm[-1]))
        L = [math.dist(a, b) for a, b in zip(pts, pts[1:])]; tot = sum(L) or 1; acc = 0; ws = []
        for l in L: ws.append(w0 + (w1 - w0) * (acc + l / 2) / tot); acc += l
        out.append((rv.get('id', 'river'), pts, ws))
    return out

def roads(W):
    width = {'kings_road': 9.0, 'pilgrim_path': 4.0, 'village_track': 3.5}
    return [(rd.get('id'), [tuple(map(float, p[:2])) for p in rd['points']], width.get(rd.get('cls'), 5.0), rd.get('cls'))
            for rd in (W.get('features', {}) or {}).get('roads', []) if len(rd.get('points', [])) >= 2]

def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
    t = 0.0 if L == 0 else max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)

def near_lines(lines, box, pad_km):
    """Only the lines with a segment near the box (keeps the per-point distance tests cheap)."""
    x0, y0, x1, y1 = box; out = []
    for ln in lines:
        pts = ln[1]
        if any(min(a[0], b[0]) - pad_km < x1 and max(a[0], b[0]) + pad_km > x0 and min(a[1], b[1]) - pad_km < y1 and max(a[1], b[1]) + pad_km > y0
               for a, b in zip(pts, pts[1:])): out.append(ln)
    return out

def river_at(x, y, RV):
    """(distance to the nearest river centre line in km, its width in m there)."""
    best = (1e9, 0.0)
    for rid, pts, ws in RV:
        for (a, b), w in zip(zip(pts, pts[1:]), ws):
            d = seg_dist(x, y, a[0], a[1], b[0], b[1])
            if d < best[0]: best = (d, w)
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

def inside(p, box): return box[0] <= p[0] < box[2] and box[1] <= p[1] < box[3]

WALLED = ('capital', 'town', 'fort', 'hill_fort', 'city')
CAMPS = ('camp', 'herders_camp', 'war_camp')
def settlement_radius_m(s):
    sz = s.get('size')
    if isinstance(sz, (int, float)) and sz > 0: return float(sz) * 500.0              # size = across, in km
    return {'hamlet': 60, 'village': 130, 'town': 260, 'capital': 520, 'ashrama': 50, 'camp': 150, 'fort': 120}.get(str(s.get('kind')), 120)

def all_settlements(W):
    return [s for r in W.get('regions', []) for s in r.get('settlements', []) or [] if s.get('pos_km')]

def settlement_plan(s, RV=()):
    """Layout of one settlement in world metres, made only from its id (doc 04 C4: city_plan).  Items:
    ('wall', p0, p1, H), ('gate', p, rot), ('palace', p), ('lot', (x0, y0, x1, y1), rich), ('hut', p, rot, w, d),
    ('round_hut', p, r), ('tent', p, rot), ('tree', p, size); every item has a seed."""
    sid = s.get('id', 'x'); R = random.Random(seed_of('settlement', sid)); kind = str(s.get('kind', 'village'))
    cx, cy = s['pos_km'][0] * 1000.0, s['pos_km'][1] * 1000.0; rad = settlement_radius_m(s); items = []
    def wet(x, y, pad):
        if not RV: return False
        d, w = river_at(x / 1000.0, y / 1000.0, RV); return d * 1000.0 < w / 2 + pad
    if kind in WALLED:
        half = rad * 0.82; H = 7.0 if kind == 'capital' else 5.0
        corners = [(cx - half, cy - half), (cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half)]
        for k in range(4):
            a, b = corners[k], corners[(k + 1) % 4]; n = max(1, int(math.dist(a, b) / 60.0))
            for i in range(n):
                p0 = (a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); p1 = (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)
                if i == n // 2: items.append(('gate', ((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2), math.atan2(b[1] - a[1], b[0] - a[0])))
                elif not wet((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, 5): items.append(('wall', p0, p1, H))
        pal = None
        if kind == 'capital': pal = (cx, cy + half * 0.25); items.append(('palace', pal))
        g = 64.0; street = 9.0; n = int(2 * half // g)
        for i in range(n):
            for j in range(n):
                lx0 = cx - half + 16 + i * g; ly0 = cy - half + 16 + j * g; lx1 = lx0 + g - street; ly1 = ly0 + g - street
                if lx1 > cx + half - 12 or ly1 > cy + half - 12: continue
                mx, my = (lx0 + lx1) / 2, (ly0 + ly1) / 2
                if pal and abs(mx - pal[0]) < 115 and abs(my - pal[1]) < 100: continue
                if abs(mx - cx) < g / 2 and kind != 'fort': continue                       # main north-south street
                if wet(mx, my, 30): continue
                rich = 0.45 if math.hypot(mx - cx, my - cy) < half * 0.4 else 0.15
                items.append(('lot', (lx0, ly0, lx1, ly1), rich))
    elif kind in CAMPS:
        for k in range(int(10 + rad / 6)):
            a = R.uniform(0, 6.283); d = rad * math.sqrt(R.random()); p = (cx + d * math.cos(a), cy + d * math.sin(a))
            if not wet(p[0], p[1], 15): items.append(('tent', p, R.uniform(0, 6.28)))
    else:                                                                              # village, ghat_village, forest_village, ashrama
        cnt = int(max(5, min(70, (rad / 11) ** 1.5 / 1.6))) if kind != 'ashrama' else 6
        for k in range(cnt):
            a = R.uniform(0, 6.283); d = 10 + (rad - 10) * math.sqrt(R.random()); p = (cx + d * math.cos(a), cy + d * math.sin(a))
            if wet(p[0], p[1], 15): continue
            if R.random() < 0.45: items.append(('round_hut', p, R.uniform(1.8, 2.6)))
            else: items.append(('hut', p, R.uniform(0, 6.28), R.uniform(4, 7), R.uniform(3.5, 5)))
        items.append(('tree', (cx + 6, cy + 4), 2.3))
    return [it + (seed_of(sid, k),) for k, it in enumerate(items)]

def anchor(it):
    """World metre point that decides which tile builds an item."""
    if it[0] == 'wall': return ((it[1][0] + it[2][0]) / 2, (it[1][1] + it[2][1]) / 2)
    if it[0] == 'lot': b = it[1]; return ((b[0] + b[2]) / 2, (b[1] + b[3]) / 2)
    return it[1]

def pois_in(W, box):
    out = []
    for r in W.get('regions', []):
        for p in r.get('poi', []) or []:
            if p.get('pos_km') and inside(p['pos_km'], box): out.append(dict(id=p.get('id'), name=p.get('name'), kind=p.get('kind'), pos_km=p['pos_km'], unlock_chapter=p.get('unlock_chapter', r.get('unlock_chapter'))))
    return out

# ================================================================ Blender part
def terrain_mat(kind):
    """Ground seen from far: soil and grass patches at 10-300 m scale (no small photo tiles that repeat), darker in hollows."""
    import bpy
    C = {'plain': [(0.16, 0.13, 0.075), (0.085, 0.11, 0.035), (0.20, 0.165, 0.095), (0.06, 0.09, 0.03)],
         'forest': [(0.05, 0.065, 0.025), (0.09, 0.075, 0.04), (0.035, 0.055, 0.02), (0.07, 0.08, 0.035)],
         'dry': [(0.30, 0.23, 0.14), (0.22, 0.17, 0.10), (0.36, 0.29, 0.18), (0.15, 0.14, 0.07)],
         'rock': [(0.20, 0.19, 0.17), (0.13, 0.12, 0.11), (0.26, 0.24, 0.21), (0.08, 0.10, 0.05)],
         'sand': [(0.42, 0.37, 0.27), (0.35, 0.30, 0.21), (0.48, 0.42, 0.31), (0.25, 0.24, 0.14)]}[kind]
    m = bpy.data.materials.new('terrain_' + kind); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; Ln = nt.links; pr = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    def nz(scale, det=4, rough=0.6):
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = rough
        Ln.new(tc.outputs['Object'], n.inputs['Vector']); return n
    big, mid, fine = nz(0.004, 5, 0.55), nz(0.03, 6, 0.6), nz(0.4, 3, 0.5)
    r1 = N.new('ShaderNodeValToRGB'); r1.color_ramp.elements[0].color = C[0] + (1,); r1.color_ramp.elements[1].color = C[1] + (1,)
    r1.color_ramp.elements[0].position = 0.38; r1.color_ramp.elements[1].position = 0.62; Ln.new(big.outputs['Fac'], r1.inputs['Fac'])
    r2 = N.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].color = C[2] + (1,); r2.color_ramp.elements[1].color = C[3] + (1,)
    r2.color_ramp.elements[0].position = 0.35; r2.color_ramp.elements[1].position = 0.65; Ln.new(mid.outputs['Fac'], r2.inputs['Fac'])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; Ln.new(fine.outputs['Fac'], mx.inputs['Factor']); Ln.new(r1.outputs['Color'], mx.inputs[6]); Ln.new(r2.outputs['Color'], mx.inputs[7])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 25.0
    mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs['Factor'].default_value = 0.5
    Ln.new(mx.outputs[2], mul.inputs[6]); Ln.new(ao.outputs['AO'], mul.inputs[7]); Ln.new(mul.outputs[2], pr.inputs['Base Color'])
    pr.inputs['Roughness'].default_value = 0.95
    bm = N.new('ShaderNodeBump'); bm.inputs['Strength'].default_value = 0.25; Ln.new(fine.outputs['Fac'], bm.inputs['Height']); Ln.new(bm.outputs['Normal'], pr.inputs['Normal'])
    return m

def make_height(W, box):
    """height(x_km, y_km) in metres for points of this tile (and its border): world noise + blended hills + river beds."""
    from mathutils import noise, Vector
    AMP = amp_grid(W); K = tile_km(W); RV = near_lines(rivers(W), box, 1.0); BASE = 3.0      # land 3 m and more above the water line (z = 0)
    def amp_at(wx, wy):
        fx, fy = wx / K - 0.5, wy / K - 0.5; i, j = math.floor(fx), math.floor(fy); u, w = fx - i, fy - j
        g = lambda a, b: AMP.get((a, b), BIOMES['plain']['hills'])
        return g(i, j) * (1 - u) * (1 - w) + g(i + 1, j) * u * (1 - w) + g(i, j + 1) * (1 - u) * w + g(i + 1, j + 1) * u * w
    def height(wx, wy):
        n0 = noise.fractal(Vector((wx * 0.35, wy * 0.35, 0.0)), 0.5, 2.0, 5, noise_basis='PERLIN_NEW') * 0.8 + 0.2 * noise.noise(Vector((wx * 2.1, wy * 2.1, 7.0)))
        h = BASE + amp_at(wx, wy) * (0.5 + 0.5 * max(-1.0, min(1.0, n0))) + 1.0 * noise.noise(Vector((wx * 6.0, wy * 6.0, 3.0)))
        if RV:
            d, w = river_at(wx, wy, RV); half = w / 2000.0
            if d < half: h = 0.6 - 4.6 * (1 - (d / half) ** 2)                               # round bed; water line z = 0 near the edge
            elif d < half + 0.15: k = (d - half) / 0.15; k = k * k * (3 - 2 * k); h = h * k + 0.6 * (1 - k)   # low sandy bank
        return h
    return height, RV

def build(tid):
    import bpy
    import city, real as RL
    W = load_world(); t = tile_by_id(W, tid); r = region_of(W, t); box = tile_box(W, t)
    bk = biome_of(t, r); B = BIOMES[bk]; x0, y0, x1, y1 = box; S = (x1 - x0) * 1000.0; OX, OY = x0 * 1000.0, y0 * 1000.0
    R = random.Random(seed_of('tile', tid)); city.R.seed(seed_of('tile', tid, 'city'))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    height, RV = make_height(W, box); RD = near_lines(roads(W), box, 0.2)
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
    M = city.materials(); RL.upgrade(M); me.materials.append(terrain_mat(B['ground']))
    if min(Hz) < 0:
        wm = bpy.data.meshes.new('water'); wm.from_pydata([(0, 0, 0), (S, 0, 0), (S, S, 0), (0, S, 0)], [], [(0, 1, 2, 3)])
        wo = bpy.data.objects.new('water_' + tid, wm); wm.materials.append(M['water']); bpy.context.scene.collection.objects.link(wo)
    place = dict(trees=[], buildings=[], fields=[], settlements=[], roads=[], markers=pois_in(W, box))
    mb = city.MB(); mb.trees = []
    loc = lambda p: (p[0] - OX, p[1] - OY)                                        # world metres -> tile metres
    # ---- roads: 10 m pieces of the world polylines whose middle is in this tile (inside town walls the streets take over)
    walls = [(s['pos_km'][0], s['pos_km'][1], settlement_radius_m(s) * 0.82 / 1000) for s in all_settlements(W) if str(s.get('kind')) in WALLED]
    for rid, pts, wid, cls in RD:
        n_in = 0
        for a, b in pieces(pts):
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            if not inside(mid, box): continue
            if any(abs(mid[0] - wx_) < h_ and abs(mid[1] - wy_) < h_ for wx_, wy_, h_ in walls): continue
            d, w = river_at(mid[0], mid[1], RV) if RV else (1e9, 0)
            if d * 1000 < w / 2: continue                                            # fords and ferries: the road stops at the water
            ax, ay = a[0] * 1000 - OX, a[1] * 1000 - OY; bx, by = b[0] * 1000 - OX, b[1] * 1000 - OY; L = math.hypot(bx - ax, by - ay) or 1
            nx_, ny_ = -(by - ay) / L * wid / 2, (bx - ax) / L * wid / 2; ex, ey = (bx - ax) / L * 0.6, (by - ay) / L * 0.6
            mb.add('road', [(ax - nx_ - ex, ay - ny_ - ey, 0.1), (bx - nx_ + ex, by - ny_ + ey, 0.1), (bx + nx_ + ex, by + ny_ + ey, 0.1), (ax + nx_ - ex, ay + ny_ - ey, 0.1)], [(0, 1, 2, 3)], tint=0.5)
            n_in += 1
        if n_in: place['roads'].append(dict(id=rid, cls=cls, pieces=n_in))
    # ---- settlements: items whose anchor is in this tile
    for s in all_settlements(W):
        rad = settlement_radius_m(s); cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000
        if cx + rad < OX or cx - rad > OX + S or cy + rad < OY or cy - rad > OY + S: continue
        built = 0
        for it in settlement_plan(s, RV):
            ax_, ay_ = anchor(it)
            if not inside((ax_ / 1000, ay_ / 1000), box): continue
            city.R.seed(it[-1]); k = it[0]; built += 1
            if k == 'wall': city.wall_run(mb, loc(it[1]), loc(it[2]), H=it[3])
            elif k == 'gate': p = loc(it[1]); city.gate(mb, p[0], p[1], it[2]); place['buildings'].append(dict(kind='gate', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 3)))
            elif k == 'palace': p = loc(it[1]); city.palace(mb, p[0], p[1]); place['buildings'].append(dict(kind='palace', pos=[round(p[0], 1), round(p[1], 1)]))
            elif k == 'lot':
                b = it[1]; city.lots(mb, b[0] - OX, b[1] - OY, b[2] - OX, b[3] - OY, rich=it[2], dens=0.95, trees=True)
                place['buildings'].append(dict(kind='town_block', box=[round(b[0] - OX, 1), round(b[1] - OY, 1), round(b[2] - OX, 1), round(b[3] - OY, 1)]))
            elif k == 'hut': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], it[3], it[4]); place['buildings'].append(dict(kind='hut', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 2)))
            elif k == 'round_hut': p = loc(it[1]); city.round_hut(mb, p[0], p[1], it[2]); place['buildings'].append(dict(kind='round_hut', pos=[round(p[0], 1), round(p[1], 1)]))
            elif k == 'tent': p = loc(it[1]); city.hut(mb, p[0], p[1], it[2], 4.0, 3.0, roof='gable'); place['buildings'].append(dict(kind='tent', pos=[round(p[0], 1), round(p[1], 1)], rot=round(it[2], 2)))
            elif k == 'tree': p = loc(it[1]); mb.trees.append((p[0], p[1], it[2], 0.1, 0.5))
        p = loc((cx, cy))
        place['settlements'].append(dict(id=s.get('id'), name=s.get('name'), kind=s.get('kind'), pos=[round(p[0], 1), round(p[1], 1)], radius=round(rad), items_here=built))
    # ---- fields: blocks of plots beside villages and in the open, off rivers, roads and settlements
    def open_ground(x, y, pad=0.0):
        if not (5 < x < S - 5 and 5 < y < S - 5): return False
        wx, wy = (x + OX) / 1000, (y + OY) / 1000
        if RV:
            d, w = river_at(wx, wy, RV)
            if d * 1000 < w / 2 + 60: return False
        if RD and road_dist_m(wx, wy, RD) < 12: return False
        return not any(math.hypot(x - st['pos'][0], y - st['pos'][1]) < st['radius'] + pad for st in place['settlements'])
    villages = [st for st in place['settlements'] if st['kind'] not in WALLED]
    nblock = int((S / 1000.0) ** 2 * 14 * B['fields']) + (3 * len(villages) if B['fields'] > 0.04 else 0)
    for k in range(nblock):
        if k < 3 * len(villages):
            st = villages[k // 3]; a0 = R.uniform(0, 6.28); dd = st['radius'] + R.uniform(60, 200); bx, by = st['pos'][0] + dd * math.cos(a0), st['pos'][1] + dd * math.sin(a0)
        else: bx, by = R.uniform(0, S), R.uniform(0, S)
        a = R.uniform(-0.25, 0.25) + R.choice([0, 1.5708]); c, s_ = math.cos(a), math.sin(a)
        pw, pd = R.uniform(35, 70), R.uniform(25, 50); nx_, ny_ = R.randint(2, 5), R.randint(2, 4); gap = 2.5
        for i in range(nx_):
            for j in range(ny_):
                lx = (i - (nx_ - 1) / 2) * (pw + gap); ly = (j - (ny_ - 1) / 2) * (pd + gap); cx = bx + lx * c - ly * s_; cy = by + lx * s_ + ly * c
                if not all(open_ground(cx + qx * c - qy * s_, cy + qx * s_ + qy * c, 15) for qx in (-pw / 2, pw / 2) for qy in (-pd / 2, pd / 2)): continue
                vs, fs, q = [], [], 4                                                  # 4x4 grid so the plot follows the ground
                for jj in range(q + 1):
                    for ii in range(q + 1):
                        px, py = (ii / q - 0.5) * pw, (jj / q - 0.5) * pd; vs.append((cx + px * c - py * s_, cy + px * s_ + py * c, 0.12))
                for jj in range(q):
                    for ii in range(q): a_ = jj * (q + 1) + ii; fs.append((a_, a_ + 1, a_ + q + 2, a_ + q + 1))
                mb.add('crop', vs, fs, tint=R.random()); place['fields'].append(dict(pos=[round(cx, 1), round(cy, 1)], size=[round(pw), round(pd)], rot=round(a, 3)))
    # ---- trees by biome density; none in rivers, on roads, in fields or inside settlements
    ntree = int((S / 1000.0) ** 2 * B['trees'] * float(E('TREE_K', '1.0'))); big = B['trees'] > 500
    for k in range(ntree):
        tx, ty = R.uniform(0, S), R.uniform(0, S); wx, wy = (tx + OX) / 1000, (ty + OY) / 1000
        if any(math.hypot(tx - st['pos'][0], ty - st['pos'][1]) < st['radius'] * 0.9 for st in place['settlements']): continue
        if RV:
            d, w = river_at(wx, wy, RV)
            if d * 1000 < w / 2 + 8: continue
        if RD and road_dist_m(wx, wy, RD) < 9: continue
        if any(abs(tx - fl['pos'][0]) < fl['size'][0] * 0.6 and abs(ty - fl['pos'][1]) < fl['size'][0] * 0.6 for fl in place['fields']): continue
        if big or R.random() < 0.7: mb.trees.append((tx, ty, R.uniform(1.2, 2.3) if big else R.uniform(0.9, 1.9), R.random(), R.random()))
    obs = mb.build(M) if mb.d else {}
    for o in obs.values():                                                           # set the built things onto the ground
        mesh = o.data; co = [0.0] * (len(mesh.vertices) * 3); mesh.vertices.foreach_get('co', co)
        for q in range(0, len(co), 3): co[q + 2] += hz(co[q], co[q + 1])
        mesh.vertices.foreach_set('co', co); mesh.update()
    trees = [tr for tr in mb.trees if 0 <= tr[0] < S and 0 <= tr[1] < S]           # (city.lots may plant trees: keep the tile's own)
    lib = RL.tree_lib(); nmod = len(lib) - 1
    for (tx, ty, ts, r1, r2) in trees:
        tr = dict(pos=[round(tx, 1), round(ty, 1)], z=round(hz(tx, ty), 2), size=round(ts, 2), model=int(r1 * nmod) % nmod, rot=round(r2 * 6.283, 2)); place['trees'].append(tr)
        RL.put_tree(tx, ty, 0.62 * ts, tr['model'], tr['rot'], z=tr['z'] - 0.1)
    return dict(W=W, t=t, box=box, biome=bk, S=S, ter=ter, place=place, hz=hz, edges=edges, grid_m=step)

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
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    pts = [b['pos'] for b in B['place']['buildings'] if 'pos' in b] + [[(b['box'][0] + b['box'][2]) / 2, (b['box'][1] + b['box'][3]) / 2] for b in B['place']['buildings'] if 'box' in b]
    pts = [p for p in pts if 0 <= p[0] <= S and 0 <= p[1] <= S]
    tx, ty = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts)) if pts else (S * 0.55, S * 0.6)
    cx, cy = max(0, tx - S * 0.35), max(0, ty - S * 0.45)
    L.camera((cx, cy, hz(cx, cy) + 90), (tx, ty, hz(tx, ty) + 3), lens=30); sc.camera.data.clip_end = 20000
    sc.render.filepath = os.path.join(out, tid + '_view.jpg'); bpy.ops.render.render(write_still=True)

def export(tid, out, ter):
    import bpy, addon_utils
    addon_utils.enable('io_scene_gltf2', default_set=True)
    for o in bpy.data.objects: o.select_set(o is ter)
    path = os.path.join(out, tid + '_terrain.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_materials='NONE')
    return path

if __name__ == '__main__':
    tid = sys.argv[-1]; t0 = time.time(); out = os.path.join(ROOT, 'out', 'world', tid); os.makedirs(out, exist_ok=True)
    B = build(tid); t = B['t']; P = B['place']
    glb = export(tid, out, B['ter'])
    json.dump(dict(tile=tid, bbox_km=B['box'], biome=B['biome'], size_m=B['S'], grid_m=B['grid_m'], edges=B['edges'], **P), open(os.path.join(out, tid + '_placements.json'), 'w'))
    render(tid, out, B)
    info = dict(tile=tid, x=t.get('x'), y=t.get('y'), map=t.get('map'), region=t.get('region'), biome=B['biome'], biome_name=t.get('biome'), bbox_km=B['box'],
                trees=len(P['trees']), buildings=len(P['buildings']), fields=len(P['fields']), roads=[r_['id'] for r_ in P['roads']], markers=len(P['markers']),
                settlements=[s['name'] for s in P['settlements'] if s['items_here']], glb_mb=round(os.path.getsize(glb) / 1e6, 2), seconds=round(time.time() - t0))
    json.dump(info, open(os.path.join(out, tid + '.json'), 'w'), indent=1)
    print('TILE OK', json.dumps(info), flush=True)
    sys.stdout.flush(); os._exit(0)
