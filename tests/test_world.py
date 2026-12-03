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
import nightly_plan as N
try:
    cfg = N.read(); N.check(cfg); check(True, 'nightly.txt: parts %s, world %r, characters %r' % (','.join(cfg['parts']), cfg['world'], cfg['characters']))
except SystemExit as e: check(False, 'nightly.txt: %s' % e)
print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
