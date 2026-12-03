"""Checks of the world data and the tile planning (no Blender):  python tests/test_world.py

- regions.json: tile ids unique, tiles on the grid and inside their map, regions known, every biome name understood
- rivers and roads: at least two points, inside the world
- settlements: inside their region's map, a layout from settlement_plan, and every item built by exactly one tile
- world_plan: the request in world.txt and the standard requests work; no matrix over 256 jobs"""
import json, math, os, sys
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
        col = mud['attrs']['COLOR_0'][:, :3] * np.array(mud['base_colour'][:3])
        check(np.abs(col.min(axis=0) - TX.palette_colours('mud', [0.0])[0]).max() < 0.01 and np.abs(col.max(axis=0) - TX.base_colour('mud')).max() < 0.01,
              'material base colour x COLOR_0 gives the Blender palette colours')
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
except ImportError as e:
    print('skip  rotation geometry and static export checks (%s)' % e)
import nightly_plan as N
try:
    cfg = N.read(); N.check(cfg); check(True, 'nightly.txt: parts %s, world %r, characters %r' % (','.join(cfg['parts']), cfg['world'], cfg['characters']))
except SystemExit as e: check(False, 'nightly.txt: %s' % e)
print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
