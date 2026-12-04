"""Checks of the world data and the tile planning (no Blender):  python tests/test_world.py

- regions.json: tile ids unique, tiles on the grid and inside their map, regions known, every biome name understood
- rivers and roads: at least two points, inside the world
- settlements: inside their region's map, a layout from settlement_plan, and every item built by exactly one tile
- world_plan: the request in world.txt and the standard requests work; no matrix over 256 jobs"""
import glob, json, math, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, os.path.join(REPO, 'pipeline'))
import tile_build as T, world_plan as P

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

W = T.load_world()
tiles = W['tiles']; ids = [t['id'] for t in tiles]; regions = {r['id']: r for r in W['regions']}
maps = {m['id']: m['bbox_km'] for m in W['map'].get('maps', [])}; k = T.tile_km(W); sx, sy = W['map']['size_km']
check(len(ids) == len(set(ids)), '%d tile ids, all different' % len(ids))
check(len({(t['x'], t['y']) for t in tiles}) == len(tiles), 'no two tiles on the same grid place')
check(all(0 <= t['x'] * k < sx and 0 <= t['y'] * k < sy for t in tiles), 'every tile inside the %s x %s km world' % (sx, sy))
check(all(t.get('region') in regions for t in tiles), 'every tile names a known region')
if maps:
    def in_map(t):
        b = T.tile_box(W, t); m = maps.get(t.get('map'))
        return m and m[0] <= b[0] and b[2] <= m[2] and m[1] <= b[1] and b[3] <= m[3]
    out = [t['id'] for t in tiles if not in_map(t)]
    check(not out, 'every tile inside its map' + ('' if not out else ': ' + ', '.join(out[:8])))
names = sorted({t.get('biome') for t in tiles})
unknown = [b for b in names if T.biome_key(b) == 'plain' and 'plain' not in str(b)]
check(not unknown, '%d biome names all understood by the tile builder%s' % (len(names), '' if not unknown else ': ' + ', '.join(unknown)))
for b in names: print('      %-24s -> %s' % (b, T.biome_key(b)))
RV = T.rivers(W); RD = T.roads(W)
check(len(RV) == len(W['features']['rivers']), '%d rivers read' % len(RV))
check(len(RD) == len(W['features']['roads']), '%d roads read' % len(RD))
check(all(-0.5 <= x <= sx + 0.5 and -0.5 <= y <= sy + 0.5 for _, pts, *_ in RV + RD for x, y in pts), 'rivers and roads inside the world')
import world_shape as WS
check(all(len(p) >= 20 for _, p, *_ in RV), 'rivers are smooth curves (sampled about every 20 m)')
again = WS.river_lines(W)
check(all(a[1] == b[1] and a[2] == b[2] for a, b in zip(RV, again)), 'river curves are the same every time')
def max_turn(p):
    t = [math.atan2(b[1] - a[1], b[0] - a[0]) for a, b in zip(p, p[1:])]
    return max((abs((v - u + math.pi) % (2 * math.pi) - math.pi) for u, v in zip(t, t[1:])), default=0)
check(all(max_turn(p) < 0.35 for _, p, *_ in RV), 'no sharp kinks in any river (turn per 20 m below 20 degrees)')
ids = {r[0]: r for r in RV}
def ends_in(rid, other):
    e = ids[rid][1][-1]; return min(math.dist(e, q) for q in ids[other][1]) < 0.03
check(all(ends_in(a, b) for a, b in (('hindon', 'yamuna'), ('krishni', 'hindon'), ('ramganga', 'ganga'), ('hiranvati', 'drishadvati')) if a in ids and b in ids),
      'tributaries end in their main river')
sar = ids.get('sarasvati')
check(not sar or (sar[2][-1] < 1.0 and max(sar[2]) > 50), 'the Sarasvati narrows to nothing at its end (sinks into the sand)')
seams = []
for tl in tiles:
    b = T.tile_box(W, tl); nb = [b[2], b[1], b[2] + k, b[3]]                    # the tile to the east
    for rid, pts, ws, *_ in RV:
        ea = sorted((round(q[1], 6), round(q[2], 3)) for poly in WS.ribbon(pts, ws, b) for q in poly if abs(q[0] - b[2]) < 1e-9)
        eb = sorted((round(q[1], 6), round(q[2], 3)) for poly in WS.ribbon(pts, ws, nb) for q in poly if abs(q[0] - nb[0]) < 1e-9)
        if ea != eb: seams.append('%s %s' % (tl['id'], rid))
check(not seams, 'river water meets on every tile edge' + ('' if not seams else ': ' + ', '.join(seams[:5])))
bf = WS.biome_field({(0, 0): 'a', (1, 0): 'b'}, 'c')
check(abs(sum(bf(1.0, 0.5).values()) - 1) < 1e-9 and bf(0.37, 1.2) == bf(0.37, 1.2), 'biome blend weights sum to 1 and repeat')
S = T.all_settlements(W); sids = [s['id'] for s in S]
check(len(sids) == len(set(sids)), '%d settlements, ids all different' % len(sids))
boxes = {t['id']: T.tile_box(W, t) for t in tiles}
orphans = []; multi = []; nitems = 0
for s in S:
    plan = T.settlement_plan(s, RV); nitems += len(plan)
    if not plan: orphans.append(s['id'] + ' (no items)')
    for it in plan:
        a = T.anchor(it); p = (a[0] / 1000.0, a[1] / 1000.0)
        owners = [tid for tid, b in boxes.items() if T.inside(p, b)]
        if not owners: orphans.append('%s %s at %.2f,%.2f km' % (s['id'], it[0], p[0], p[1]))
        if len(owners) > 1: multi.append(s['id'])
check(not multi, 'every settlement item belongs to one tile only')
check(not orphans, '%d settlement items, each on a tile%s' % (nitems, '' if not orphans else ': ' + '; '.join(orphans[:6])))
# ---- set-piece ground (school of arms, the target tree of ch01): no house stands on it
CLR = T.clear_spots(W); inside_clear = []
def _hits(box, c):
    nx = min(max(c[0], box[0]), box[2]); ny = min(max(c[1], box[1]), box[3])
    return math.hypot(nx - c[0], ny - c[1]) < c[2]
for s in S:
    for it in T.settlement_plan(s, RV):
        if it[0] == 'lot': box = it[1]
        elif it[0] in ('hut', 'round_hut', 'tent'): a = T.anchor(it); box = (a[0] - 4, a[1] - 4, a[0] + 4, a[1] + 4)
        else: continue
        inside_clear += ['%s %s' % (s['id'], it[0]) for c in CLR if _hits(box, c)]
check(any(r == 20.0 for *_, r in CLR), 'locations.json clear_radius_m reaches the world builder (target tree of the school of arms)')
check(not inside_clear, '%d set-piece clear spots: no house, hut or tent stands on them%s' % (len(CLR), '' if not inside_clear else ': ' + ', '.join(inside_clear[:6])))
again = T.settlement_plan(S[0], RV)
check(again == T.settlement_plan(S[0], RV), 'settlement layout is the same every time (seeded by its id)')
for req in ('all', 'settlement hastinapura', 'chapter 1', 'map heartland', 'region khandava + tiles t_09_09'):
    try:
        r = P.pick(req, W); check(True, 'world_plan %-36r -> %d heartland + %d far tiles' % (req, len(r['heartland']), len(r['far'])))
    except SystemExit as e: check(False, 'world_plan %r: %s' % (req, e))
if os.path.exists(os.path.join(REPO, 'world.txt')):
    try:
        r = P.pick(P.request(), W); check(True, 'world.txt asks for %d tiles' % (len(r['heartland']) + len(r['far'])))
    except SystemExit as e: check(False, 'world.txt: %s' % e)
# ---- rotation rule (doc 15 4.2 #6): rot 0 faces south, forward = (sin rot, -cos rot), Unity yaw = 180 - deg(rot)
for rot, want in ((0.0, 180.0), (math.pi / 2, 90.0), (math.pi, 0.0), (-math.pi / 2, 270.0)):
    check(abs(T.unity_yaw_deg(rot) - want) < 0.01, 'rotation rule: rot %.2f -> Unity yaw %.0f (front %s)' % (rot, want, {180: 'south', 90: 'east', 0: 'north', 270: 'west'}[int(want)]))
bad = [r for r in [k * 0.37 for k in range(-20, 20)] if math.dist(T.forward(r), (math.sin(math.radians(T.unity_yaw_deg(r))), math.cos(math.radians(T.unity_yaw_deg(r))))) > 1e-4]
check(not bad, 'Unity forward (sin yaw, cos yaw) equals forward(rot) for every turn')
# ---- town blocks (tile_build.lot_plan, built by city.lots): every street front built up with houses or shops, the
#      courtyards behind them, nothing in the strip by the street (house-front street life) or in the courtyard strip
#      (courtyard street life), no two buildings on each other, the same layout every time, varied and richer by the palace
def _box_of(h):
    if h['k'] in ('house', 'shed'): P_ = T.house_corners(dict(h, porch=h.get('porch', 0.0)))
    elif h['k'] in ('shrine', 'well'): r = 1.5 if h['k'] == 'shrine' else 1.2; P_ = [(h['x'] - r, h['y'] - r), (h['x'] + r, h['y'] + r)]
    else: return None
    return (min(p[0] for p in P_), min(p[1] for p in P_), max(p[0] for p in P_), max(p[1] for p in P_))
cover_all, thin, clash, in_strip, in_court, nblk = [], [], [], [], [], 0
kinds = {}; by_ring = {'centre': [0, 0], 'edge': [0, 0]}
for s in S:
    if str(s.get('kind')) not in T.WALLED: continue
    for it in T.settlement_plan(s, RV):
        if it[0] != 'lot': continue
        b = it[1]; nblk += 1; plan = T.lot_plan(b, it[2], T.lot_seed(it), it[3]); B_ = [(h, _box_of(h)) for h in plan if _box_of(h)]
        for i in range(len(B_)):
            for j in range(i + 1, len(B_)):
                p_, q_ = B_[i][1], B_[j][1]
                if p_[0] < q_[2] - 0.02 and q_[0] < p_[2] - 0.02 and p_[1] < q_[3] - 0.02 and q_[1] < p_[3] - 0.02: clash.append('%s %s' % (s['id'], b))
        for k_, (p0, u, n_, L) in enumerate(T.block_edges(b)):
            iv = []
            for h, bx in B_:
                cs = [(bx[0], bx[1]), (bx[2], bx[1]), (bx[2], bx[3]), (bx[0], bx[3])]
                off = [(x - p0[0]) * n_[0] + (y - p0[1]) * n_[1] for x, y in cs]; al = [(x - p0[0]) * u[0] + (y - p0[1]) * u[1] for x, y in cs]
                if min(off) < T.LOT_FRONT_M - 0.01: in_strip.append('%s %s %s' % (s['id'], b, h['k']))
                perp = (b[3] - b[1]) if k_ in (0, 2) else (b[2] - b[0])                      # (a narrow block of shop-houses back to back has no courtyard)
                if perp >= T.LOT_COURT_MIN_M and max(off) > 10.6 and min(off) < 13.8 and max(al) > 11.0 and min(al) < L - 11.0: in_court.append('%s %s %s' % (s['id'], b, h['k']))
                if h['k'] in ('house', 'shrine') and min(off) <= 4.0: iv.append((max(0.0, min(al)), min(L, max(al))))
            got = reach = 0.0
            for lo, hi in sorted(iv):
                lo = max(lo, reach)
                if hi > lo: got += hi - lo; reach = hi
            cover_all.append(got / L)
            if got / L < 0.6: thin.append('%s %s edge %d %.0f %%' % (s['id'], b, k_, 100 * got / L))
        if s['id'] == 'hastinapura':
            ring = 'centre' if it[2] > 0.6 else ('edge' if it[2] < 0.25 else None)
            for h in plan:
                if h['k'] != 'house': continue
                for key in ('roof', 'wall', 'storeys'): kinds.setdefault(key, set()).add(h[key])
                kinds.setdefault('shop', set()).add(h['shop'])
                if ring: by_ring[ring][0] += 1; by_ring[ring][1] += h['roof'].startswith('tile') or h['storeys'] == 2
check(nblk and min(cover_all) >= 0.6 and sum(cover_all) / len(cover_all) >= 0.8,
      '%d town blocks: house and shop fronts line every street edge (%.0f %% of the edge length on average, least %.0f %%)' % (nblk, 100 * sum(cover_all) / max(1, len(cover_all)), 100 * min(cover_all or [0]))
      + ('' if not thin else ': thin ' + '; '.join(thin[:5])))
check(not in_strip and not in_court, 'town blocks: nothing built in the %.1f m by the street nor in the courtyard strip behind the street houses' % T.LOT_FRONT_M
      + ('' if not in_strip + in_court else ': ' + '; '.join((in_strip + in_court)[:5])))
check(not clash, 'town blocks: no two houses, sheds, shrines or wells on each other' + ('' if not clash else ': ' + '; '.join(clash[:5])))
lt = [it for it in T.settlement_plan(S[0] if str(S[0].get('kind')) in T.WALLED else [s for s in S if str(s.get('kind')) in T.WALLED][0], RV) if it[0] == 'lot'][:3]
check(all(T.lot_plan(it[1], it[2], T.lot_seed(it), it[3]) == T.lot_plan(it[1], it[2], T.lot_seed(it), it[3]) for it in lt), 'a town block is laid out the same every time (seeded by its item)')
want = dict(roof={'thatch_gable', 'thatch_hip', 'thatch_end', 'tile_gable', 'tile_hip', 'barrel', 'terrace'}, wall={'mud', 'lime', 'brick'}, storeys={1, 2}, shop={True, False})
check(all(kinds.get(k_, set()) >= v for k_, v in want.items()) and by_ring['centre'][0] and by_ring['edge'][0]
      and by_ring['centre'][1] / by_ring['centre'][0] > 2 * by_ring['edge'][1] / by_ring['edge'][0],
      'Hastinapura houses vary (roofs %s; walls %s; 1 and 2 storeys; shops) and are richer by the palace (tile roof or upper storey: %.0f %% there, %.0f %% by the walls)'
      % (', '.join(sorted(kinds.get('roof', ()))), ', '.join(sorted(kinds.get('wall', ()))), 100 * by_ring['centre'][1] / max(1, by_ring['centre'][0]), 100 * by_ring['edge'][1] / max(1, by_ring['edge'][0])))
gates_out = []; ngates = 0
for s in S:
    if str(s.get('kind')) not in T.WALLED: continue
    cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000
    for it in T.settlement_plan(s, RV):
        if it[0] != 'gate': continue
        ngates += 1; f = T.forward(it[2]); d = (it[1][0] - cx, it[1][1] - cy); half = T.settlement_radius_m(s) * 0.82
        if abs(f[0] * d[0] + f[1] * d[1] - half) > 0.5: gates_out.append(s['id'])          # on the wall whose outside is forward
check(ngates and not gates_out, '%d town gates: each one stands in the wall whose outside is forward(rot)' % ngates + ('' if not gates_out else ': ' + ', '.join(gates_out[:5])))
# ---- closed town walls: along every side the walls, the gatehouse and the corner towers leave no gap over 0.5 m
#      (beside a gate the walls run into its towers; the passage is inside the gatehouse); only a river may cut a wall
def wall_gaps(s, RV):
    cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000; half = T.settlement_radius_m(s) * 0.82; e = T.WALL_BASE_M / 2
    corners = [(cx - half, cy - half), (cx + half, cy - half), (cx + half, cy + half), (cx - half, cy + half)]
    plan = T.settlement_plan(s, RV); bad = []
    for k in range(4):
        a, b = corners[k], corners[(k + 1) % 4]; L = math.dist(a, b); u = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        along = lambda p: (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]
        off = lambda p: abs(-(p[0] - a[0]) * u[1] + (p[1] - a[1]) * u[0])            # distance from this side's wall line
        cover, gate = [], None
        for it in plan:
            if it[0] == 'wall' and off(it[1]) < 0.05 and off(it[2]) < 0.05: cover.append(tuple(sorted((along(it[1]), along(it[2])))))
            elif it[0] == 'gate' and off(it[1]) < 0.05: gate = along(it[1]); cover.append((gate - T.GATE_HALF_M, gate + T.GATE_HALF_M))
            elif it[0] == 'tower' and off(it[1]) < 0.05: cover.append((along(it[1]) - it[3] / 2, along(it[1]) + it[3] / 2))
        if gate is None: bad.append('%s side %d: no gate' % (s['id'], k)); continue
        reach = -e
        for lo, hi in sorted(cover) + [(L + e, L + e)]:
            if lo - reach > 0.5:
                gm = (reach + lo) / 2; q = (a[0] + u[0] * gm, a[1] + u[1] * gm)
                near_gate = reach > gate - T.GATE_HALF_M - 60 and lo < gate + T.GATE_HALF_M + 60
                d, w = T.river_at(q[0] / 1000, q[1] / 1000, RV) if RV else (1e9, 0)
                what = '%s side %d: %.1f m open at %.0f m%s' % (s['id'], k, lo - reach, gm, ' (beside the gate)' if near_gate else '')
                if d * 1000 >= w / 2 + 5: bad.append(what)
                elif near_gate: print('note  river through the wall beside a gate: ' + what)
            reach = max(reach, hi)
    return bad
walled = [s for s in S if str(s.get('kind')) in T.WALLED]
gaps = [g for s in walled for g in wall_gaps(s, ())] + [g for s in walled for g in wall_gaps(s, RV)]
check(walled and not gaps, '%d walled towns: walls + gatehouses + corner towers close every side (no gap over 0.5 m beside any gate or at any corner; only river channels cut walls)' % len(walled)
      + ('' if not gaps else ': ' + '; '.join(gaps[:6])))
# ---- no gate, wall or road in water (doc 04 C4): rivers bend round walled towns, gates are only placed on dry ground,
#      and every city tile lays its town out the same way (each tile sees all rivers near the town)
close = []
for s in walled:
    cx, cy = s['pos_km']; h = T.settlement_radius_m(s) * WS.WALL_K / 1000.0
    for rid, pts, ws in RV:
        d = min((WS.square_out(p, (cx, cy), h) * 1000 - w / 2, k) for k, (p, w) in enumerate(zip(pts, ws)))
        if d[0] < WS.TOWN_CLEAR_KM * 1000 - 10: close.append('%s: %s water %.0f m from the wall' % (s['id'], rid, d[0]))
check(not close, 'rivers bend round walled towns: water stays %.0f m (less 10) outside every town wall' % (WS.TOWN_CLEAR_KM * 1000) + ('' if not close else ': ' + '; '.join(close[:5])))
city_tiles = {}
for tl in tiles:
    b = T.tile_box(W, tl)
    for s in walled:
        cx, cy = s['pos_km']; h = T.settlement_radius_m(s) * 0.82 / 1000.0 + T.GATE_APPROACH_M / 1000.0
        if cx - h < b[2] and cx + h > b[0] and cy - h < b[3] and cy + h > b[1]: city_tiles.setdefault(tl['id'], []).append(s)
wet_items, gate_err, n_items = [], [], 0
for tid, towns in sorted(city_tiles.items()):
    b = boxes[tid]; RVn = T.near_lines(RV, b, 1.0)                                 # what one tile's job sees of the rivers
    for s in towns:
        G = T.gates_of(s, RV)
        if len(G) != 4: gate_err.append('%s: %d gates' % (s['id'], len(G)))
        if T.gates_of(s, RVn) != G: gate_err.append('%s: tile %s would place other gates' % (s['id'], tid))
        for it in T.settlement_plan(s, RV):
            a = T.anchor(it)
            if not T.inside((a[0] / 1000, a[1] / 1000), b): continue
            n_items += 1; what = '%s %s %s at %.0f,%.0f' % (tid, s['id'], it[0], a[0], a[1])
            if it[0] == 'gate':
                f = T.forward(it[2]); ap = (it[1][0] + f[0] * T.GATE_APPROACH_M, it[1][1] + f[1] * T.GATE_APPROACH_M)
                if (it[1][0], it[1][1], it[2]) not in G: gate_err.append(what + ' (not one of gates_of)')
                if T.wet_m(it[1][0], it[1][1], T.GATE_HALF_M + 5, RV) or T.wet_m(ap[0], ap[1], 5, RV): wet_items.append(what + ' (gate or its approach)')
            elif it[0] == 'wall':
                if any(T.wet_m(q[0], q[1], T.WALL_BASE_M / 2, RV) for q in (it[1], it[2], a)): wet_items.append(what)
            elif it[0] == 'tower' and T.wet_m(it[1][0], it[1][1], it[3] / 2, RV): wet_items.append(what)
check(city_tiles and not wet_items and not gate_err, '%d city tiles (%d items of their walled towns): no gate, gate approach, wall or tower in a river; 4 gates per town, the same from every tile'
      % (len(city_tiles), n_items) + ('' if not wet_items + gate_err else ': ' + '; '.join((wet_items + gate_err)[:5])))
road_err = []
for rid, pts, wid, cls in RD:
    for s in walled:
        cx, cy = s['pos_km']; h = T.settlement_radius_m(s) * 0.82 / 1000.0; sq = (cx - h, cy - h, cx + h, cy + h)
        if not any(T.inside(p, sq) for p in pts) and not any(T.clip_t(a, c, sq) for a, c in zip(pts, pts[1:])): continue
        G = T.gates_of(s, RV); gk = {(round(g[0] / 1000, 6), round(g[1] / 1000, 6)) for g in G}
        hits = [p for p in pts if (round(p[0], 6), round(p[1], 6)) in gk]
        if not hits: road_err.append('%s enters %s not through a gate' % (rid, s['id'])); continue
        near = [p for p in pts if WS.square_out(p, (cx, cy), h) < T.GATE_APPROACH_M / 1000 + 1e-6 and T.wet_m(p[0] * 1000, p[1] * 1000, 2, RV)]
        if near: road_err.append('%s: a point at %s gate in water' % (rid, s['id']))
check(not road_err, 'roads into walled towns run through a gate and its dry approach (no road ends in water at a town)' + ('' if not road_err else ': ' + '; '.join(road_err[:5])))
# inside a walled town a road runs along the streets: no block (nor its houses) within its half width of its middle line
on_blocks = []; nseg = 0
for s in walled:
    cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000; h = T.settlement_radius_m(s) * 0.82
    lots = [it[1] for it in T.settlement_plan(s, RV) if it[0] == 'lot']
    for rid, pts, wid, cls in RD:
        for a, c in zip(pts, pts[1:]):
            a, c = (a[0] * 1000, a[1] * 1000), (c[0] * 1000, c[1] * 1000); L = math.dist(a, c)
            if max(abs(a[0] - cx), abs(a[1] - cy)) > h or max(abs(c[0] - cx), abs(c[1] - cy)) > h: continue
            nseg += 1
            for k in range(int(L / 1.0) + 1):
                q = (a[0] + (c[0] - a[0]) * k / max(1, int(L)), a[1] + (c[1] - a[1]) * k / max(1, int(L)))
                hit = [b for b in lots if math.hypot(max(b[0] - q[0], 0, q[0] - b[2]), max(b[1] - q[1], 0, q[1] - b[3])) < wid / 2 - 0.5]
                if hit: on_blocks.append('%s %s at (%.0f, %.0f)' % (rid, s['id'], q[0], q[1])); break
check(nseg and not on_blocks, 'roads inside walled towns run along the streets (%d pieces): none crosses a block of houses' % nseg + ('' if not on_blocks else ': ' + '; '.join(on_blocks[:5])))
# the rule itself, on a made-up river through the north gate of a made-up town, and one along its whole east side
town = dict(id='test_town', kind='town', pos_km=[50.0, 50.0], size=0.5); hx = T.settlement_radius_m(town) * 0.82 / 1000
gx0 = T.gate_slots(town)[2][3][0] / 1000.0                                         # a stream from the north through the north gate
north = [(gx0 + 0.01 * math.sin(k / 3.0), 50.8 - k * 0.04) for k in range(0, 41)]
east = [(50.0 + hx + 0.005, 49.0 + k * 0.05) for k in range(0, 41)]
for name, river, side in (('north gate', north, 2), ('east side', east, 1)):
    RVt = WS.RiverSet([('test', river, [30.0] * len(river))], {}); slots = T.gate_slots(town, RVt); plan = T.settlement_plan(town, RVt, clear=[])
    gk = slots[side]; wet_plan = [it[0] for it in plan if it[0] in ('gate', 'wall', 'tower') and T.wet_m(*T.anchor(it), 1.0, RVt)]
    if name == 'north gate':
        ok = gk[1] not in (None, gk[2] // 2) and not T.wet_m(gk[3][0], gk[3][1], T.GATE_HALF_M, RVt)
        rd = T.through_gates([(gx0 + 0.03, 50.6), (gx0 + 0.03, 49.4)], [town], RV=RVt); ok = ok and (round(gk[3][0] / 1000, 6), round(gk[3][1] / 1000, 6)) in {(round(p[0], 6), round(p[1], 6)) for p in rd}
        check(ok and not wet_plan, 'gate rule: a river over the middle of the north wall moves that gate to the nearest dry place on the wall, and the road follows it')
    else:
        check(gk[1] is None and sum(1 for it in plan if it[0] == 'gate') == 3 and not wet_plan, 'gate rule: a side whose whole length is river gets no gate, and no wall or tower stands in the water')
try:
    import numpy as np, types
    for _n in ('bpy', 'bmesh'): sys.modules.setdefault(_n, types.ModuleType(_n))
    import city
    for name, make in (('gate', lambda mb, r: city.gate(mb, 100.0, 200.0, r)), ('hut', lambda mb, r: city.hut(mb, 100.0, 200.0, r, 5.0, 4.0))):
        wrong = []
        for r in (0.0, 0.8, math.pi / 2, 2.5, math.pi, -1.2):
            mb = city.MB(); city.R.seed(5); make(mb, r)
            P = np.concatenate([np.array(v)[:, :2] for v, f, t in mb.d.values()]); m = P.mean(axis=0) - (100.0, 200.0); m /= np.linalg.norm(m)
            if float(m @ np.array(T.forward(r))) < 0.94: wrong.append(round(r, 2))
        check(not wrong, 'city.%s built with rot: its front (%s) lies along forward(rot)' % (name, 'torana' if name == 'gate' else 'door, veranda') + ('' if not wrong else ': wrong at ' + str(wrong)))
    # ---- the wall sizes tile_build lays towns out with are the ones city.py builds, and a wall run that ends beside a
    #      gate (GATE_TUCK inside it) is hidden in the gate tower at every height (so neither mesh nor hull has a gap)
    check((T.GATE_HALF_M, T.GATE_TUCK_M, T.WALL_BASE_M) == (city.gate_half_width(), city.GATE_TUCK, city.WALL_BASE),
          'tile_build wall sizes match city.py (gate half width %.2f m, tuck %.1f m, wall base %.1f m)' % (T.GATE_HALF_M, T.GATE_TUCK_M, T.WALL_BASE_M))
    mb = city.MB(); city.gate(mb, 0.0, 0.0, 0.0); G = np.array(mb.d['brick'][0]); G0 = G[np.abs(G[:, 2]) < 1e-6]
    check(abs(np.abs(G0[:, 0]).max() - T.GATE_HALF_M) < 0.01, 'city.gate is %.2f m wide at the ground (2 x GATE_HALF_M)' % (2 * np.abs(G0[:, 0]).max()))
    tw = G[G[:, 0] > 0]; z_top = tw[:, 2].max(); bot, top = tw[tw[:, 2] < 1e-6], tw[tw[:, 2] > z_top - 1e-6]
    def in_tower(p):                                                                 # inside the east tower's tapered brick block
        f = p[2] / z_top; lo = lambda i: bot[:, i].min() * (1 - f) + top[:, i].min() * f; hi = lambda i: bot[:, i].max() * (1 - f) + top[:, i].max() * f
        return 0 <= p[2] <= z_top and lo(0) < p[0] < hi(0) and lo(1) < p[1] < hi(1)
    hidden = []
    for H in (5.0, 7.0):
        end = T.GATE_HALF_M - T.GATE_TUCK_M; mb = city.MB(); city.wall_run(mb, (end, 0.0), (end + 50.0, 0.0), H=H)
        Wv = np.concatenate([np.array(v) for v, f, t in mb.d.values()]); ends = Wv[np.abs(Wv[:, 0] - end) < 1e-6]
        hidden.append(len(ends) >= 8 and all(in_tower(p) for p in ends))
    check(all(hidden), 'the end of a wall beside a gate (5 m and 7 m walls) lies inside the gate tower')
    # ---- static export (pipeline/tile_export.py): faces, quantized positions, colours, colliders, read back
    import tempfile, tile_export as TX
    box_v = [(0, 0, 0), (4, 0, 0), (4, 3, 0), (0, 3, 0), (0, 0, 2), (4, 0, 2), (4, 3, 2), (0, 3, 2)]
    box_f = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
    V = np.array(box_v, float) + (500.0, 250.0, 3.0); far = np.array(box_v, float) + (990.0, 990.0, 9.0)
    data = {'mud': (np.concatenate([V, far]), box_f + [tuple(i + 8 for i in f) for f in box_f], [0.0] * 8 + [1.0] * 8),
            'river': (np.array([(0, 100, 0.65), (1000, 100, 0.65), (1000, 140, 0.65), (0, 140, 0.65)], float), [(0, 1, 2, 3)], [0.5] * 4)}
    parts = {0: ('misc', 'none'), 1: ('house', 'hull'), 2: ('house', 'hull'), 3: ('river', 'none')}
    tags = {'mud': [(1, 1)] * 5 + [(2, 2)] * 5, 'river': [(3, 3)]}
    with tempfile.TemporaryDirectory() as tmp:
        sm = TX.export_static(os.path.join(tmp, 's.glb'), data, tags, parts, {'tile': 'test'})
        J, prims = TX.read_glb(os.path.join(tmp, 's.glb'))
        names = sorted(p['node'] for p in prims)
        check(names == ['buildings_mud', 'water_water'], 'static glb: one node per group and material, river water named "water": %s' % names)
        mud = [p for p in prims if p['node'] == 'buildings_mud'][0]; Pm = mud['attrs']['POSITION']
        check(len(mud['indices']) == 2 * 5 * 2 * 3 and 'NORMAL' not in mud['attrs'] and len(Pm) == 2 * 5 * 4, 'faceted mesh: corners split per face (40), 20 triangles, flat normals left to the client')
        want = np.concatenate([TX.to_gltf(data['mud'][0])[list(f)] for f in data['mud'][1]])
        check(np.abs(np.sort(Pm, axis=0) - np.sort(want, axis=0)).max() < 0.02, 'quantized positions read back within 2 cm (glTF axes: x east, y up, -z north)')
        check(J.get('extensionsRequired') == ['KHR_mesh_quantization'], 'static glb declares KHR_mesh_quantization')
        col = mud['attrs']['COLOR_0'][:, :3] * np.array(mud['base_colour'][:3]) * np.array(mud['material_extras'].get('texture_mean', [1, 1, 1]))
        pc = TX.palette_colours('mud', [0.0, 1.0])
        check(all(min(np.abs(c - pc[0]).max(), np.abs(c - pc[1]).max()) < 0.01 for c in col) and np.abs(col - pc[0]).max(axis=1).min() < 0.01 and np.abs(col - pc[1]).max(axis=1).min() < 0.01,
              'material colour (texture mean x baseColorFactor) x COLOR_0 gives the Blender palette colours')
        mt = J['materials'][[m['name'] for m in J['materials']].index('mud')]; uris = [J['images'][J['textures'][i]['source']]['uri'] for i in range(len(J['textures']))]
        uv = mud['attrs']['TEXCOORD_0']; import pbr_lib
        check(all(k in mt['pbrMetallicRoughness'] for k in ('baseColorTexture', 'metallicRoughnessTexture')) and 'normalTexture' in mt and 'occlusionTexture' in mt
              and all(u.startswith(TX.TEX_URI) and os.path.basename(u) in pbr_lib.files('mud_plaster').values() for u in uris),
              'textured material: base colour, normal and ORM maps of the shared PBR set (%s)' % ', '.join(uris))
        check(uv.min() >= 0 and uv.max() <= 4.0 / pbr_lib.SETS['mud_plaster']['size_m'] + 1.01, 'texture coordinates: metres / repeat, small numbers (%.2f..%.2f)' % (uv.min(), uv.max()))
        # corner shading: a 3 m wall standing on the ground gets a corner row at the dirt line, darker below it
        mbW = {'mud': (np.array([(0, 0, 0), (4, 0, 0), (4, 0, 3), (0, 0, 3)], float), [(0, 1, 2, 3)], [1.0] * 4)}
        TX.export_static(os.path.join(tmp, 'w.glb'), mbW, {'mud': [(1, 1)]}, {0: ('misc', 'none'), 1: ('house', 'hull')}, {'tile': 'test'}, raw={'mud': mbW['mud'][0]})
        Jw, pw = TX.read_glb(os.path.join(tmp, 'w.glb')); Pw = np.concatenate([p['attrs']['POSITION'] for p in pw]); Cw = np.concatenate([p['attrs']['COLOR_0'][:, 0] for p in pw])
        low, high = Cw[Pw[:, 1] < 0.01].mean(), Cw[Pw[:, 1] > 2.9].mean()
        check(np.any(np.abs(Pw[:, 1] - TX.BANDS['mud']) < 0.01) and low < 0.75 * high, 'wall on the ground: dirt line row at %.1f m, foot %.0f %% as bright as the top' % (TX.BANDS['mud'], 100 * low / high))
        wat = [p for p in prims if p['node'] == 'water_water'][0]
        check(abs(wat['attrs']['POSITION'][:, 1].max() - 0.65) < 0.001 and wat['extras'].get('water') and not wat['extras'].get('solid'), 'water surface at 0.65 m, flagged water, not solid')
        rv = np.array([(0, 0, 0), (6, 0, 0), (6, 2, 0), (0, 2, 0), (0, 0, 3), (6, 0, 3), (6, 2, 3), (0, 2, 3)], float)
        a = 0.6; rv = rv @ np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]])
        b_ = TX.obb(rv); ext = b_[0].max(axis=0) - b_[0].min(axis=0)
        check(abs(np.ptp(b_[0] @ np.array([math.cos(a), math.sin(a), 0]))) < 6.05 and len(b_[1]) == 12, 'collider box of a turned house follows its turn (6 m long, not the 7+ m of an axis box)')
        C = TX.colliders(data, tags, parts, lambda P: None)
        TX.export_collision(os.path.join(tmp, 'c.glb'), C, {'tile': 'test'})
        J2, cp = TX.read_glb(os.path.join(tmp, 'c.glb'))
        check([p['node'] for p in cp] == ['collision_houses'] and len(cp[0]['indices']) == 2 * 36, 'collision glb: one box per house, water and roads not solid')
        TX.export_collision(os.path.join(tmp, 'e.glb'), {}, {'tile': 'empty'}); Je, pe = TX.read_glb(os.path.join(tmp, 'e.glb'))
        check(pe == [] and 'meshes' not in Je and 'buffers' not in Je, 'a tile with nothing built writes a valid empty glb (no empty arrays)')
        # shared meshes: 30 beams of 3 sizes (within one size class), turned and set on gently sloping ground, plus
        # 2 odd pieces; the beams are stored once and placed by instances, read back where they were built
        Vs, Vr, Fs, Ts, tg = [], [], [], [], []
        for k in range(32):
            a = 0.37 * k; c, s_ = math.cos(a), math.sin(a); L_ = (2.0, 2.05, 2.1)[k % 3] if k < 30 else 5.0 + k
            loc = [(x * L_, y * 0.16, z * 0.3) for x, y, z in [(0, 0, 0), (1, 0, 0), (1, 1, 0), (0, 1, 0), (0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)]]
            raw_ = [(40.0 + 9 * (k % 8) + x * c - y * s_, 60.0 + 9 * (k // 8) + x * s_ + y * c, z + 2.0) for x, y, z in loc]
            n0 = len(Vr); Vr += raw_; Vs += [(x, y, z + 3.0 + 0.002 * x) for x, y, z in raw_]
            Fs += [tuple(i + n0 for i in f) for f in box_f]; Ts += [0.4] * 8; tg += [(1, 100 + k)] * 5
        dataS = {'timber': (np.array(Vs), Fs, Ts)}; partsS = {0: ('misc', 'none'), 1: ('house', 'hull')}
        sm = TX.export_static(os.path.join(tmp, 'i.glb'), dataS, {'timber': tg}, partsS, {'tile': 'test'}, raw={'timber': np.array(Vr)})
        Ji, pi_ = TX.read_glb(os.path.join(tmp, 'i.glb')); shared = [k for k, v in sm.items() if v.get('instances')]
        back = np.concatenate([p['attrs']['POSITION'] for p in pi_]); want = np.concatenate([TX.to_gltf(np.array(Vs)[list(f)]) for f in Fs])
        far = max(np.min(np.linalg.norm(back[:, None] - w[None], axis=2), axis=0).max() for w in np.array_split(want, 40))
        check(len(shared) == 1 and sm[shared[0]]['instances'] == 30 and 'EXT_mesh_gpu_instancing' in Ji.get('extensionsRequired', [])
              and sum(len(p['indices']) for p in pi_) == 32 * 5 * 6 and far < 0.02,
              'static glb: a shape used 30 times is stored once and placed by 30 instances (EXT_mesh_gpu_instancing); read back, every corner is where it was built (%.3f m)' % far)
except ImportError as e:
    print('skip  rotation geometry and static export checks (%s)' % e)
# ---- static glb size: a tile must stream in quickly (the capital tile was 15.7 MB before shared meshes)
STATIC_MAX_MB = 8.0
built = sorted(glob.glob(os.path.join(REPO, 'pipeline', 'out', 'world', '*', '*_static.glb')))
big = ['%s %.1f MB' % (os.path.basename(f), os.path.getsize(f) / 1e6) for f in built if os.path.getsize(f) > STATIC_MAX_MB * 1e6]
if built: check(not big, '%d built tiles: every _static.glb under %.0f MB (largest %.1f MB)' % (len(built), STATIC_MAX_MB, max(os.path.getsize(f) for f in built) / 1e6) + ('' if not big else ': ' + ', '.join(big)))
else: print('skip  static glb size (no tiles built in pipeline/out/world)')
# ---- street life in built tiles: every entry names a library prop or animal, with tile position, height and turn
LIFE = json.load(open(os.path.join(REPO, 'game', 'world', 'life.json'), encoding='utf-8'))['library']
known = {k: set(LIFE[k]) for k in ('props', 'animals')}
lived = [f for f in sorted(glob.glob(os.path.join(REPO, 'pipeline', 'out', 'world', '*', '*_placements.json'))) if 'life' in json.load(open(f))]
if lived:
    bad_life, n_life = [], 0
    for f in lived:
        P = json.load(open(f)); size = float(P.get('size_m', 1000))
        for q in P['life']:
            n_life += 1; kind = 'animals' if q.get('type') == 'animal' else 'props'
            if q.get('id') not in known[kind] or not (0 <= q['pos'][0] <= size and 0 <= q['pos'][1] <= size) or 'z' not in q or 'yaw_deg' not in q:
                bad_life.append('%s %s' % (os.path.basename(f), q.get('id')))
    check(n_life and not bad_life, '%d built tiles with street life: %d props and animals, each a library id inside its tile with height and turn' % (len(lived), n_life)
          + ('' if not bad_life else ': ' + ', '.join(bad_life[:5])))
else: print('skip  street life in built tiles (no tile built with place.life)')
import nightly_plan as N
try:
    cfg = N.read(); N.check(cfg); check(True, 'nightly.txt: parts %s, world %r, characters %r' % (','.join(cfg['parts']), cfg['world'], cfg['characters']))
except SystemExit as e: check(False, 'nightly.txt: %s' % e)
print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
