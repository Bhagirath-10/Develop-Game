"""Checks of the street-life rules and placements (no Blender):  python tests/test_life.py

- game/world/life.json is valid JSON and passes game/schema/life.schema.json (when the jsonschema module is there)
- its library is exactly the props of pipeline/props.py and the animals of pipeline/animals.py; animals point to roster
  animals; when the built catalogues are there, footprints and LOD triangle counts agree with them and LOD1 < LOD0
- every set member is in the library (animals with a clip they have), every zone's sets exist, every set is used, zone
  settlement kinds exist in the world, props and animals only name known zones
- pipeline/life_plan.py on real settlements (a capital, a town, villages, a ghat village, a herders camp): same answer
  twice; every zone that should have things has them; and, checked here with our own geometry, NOTHING stands on a world
  road, in a gate passage or its approach, in the middle lane of a street between two blocks, on a wall, or in river
  water; no two things on the same spot."""
import json, math, os, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(REPO, 'pipeline')
sys.path.insert(0, P)
import tile_build as TB, life_plan as LP, props as PR, animals as AN

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f: return json.load(f)

L = load('game', 'world', 'life.json'); S = load('game', 'schema', 'life.schema.json'); roster = load('game', 'characters', 'roster.json')
try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(L), key=lambda e: list(e.path))
    check(not errs, 'life.json passes life.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

# ---- library against the builders and the catalogues
lp, la = L['library']['props'], L['library']['animals']
check(set(lp) == set(PR.SPEC), 'library props are the props of props.py (%d)' % len(PR.SPEC) + ('' if set(lp) == set(PR.SPEC) else ': %s' % sorted(set(lp) ^ set(PR.SPEC))))
check(set(la) == set(AN.SPEC), 'library animals are the animals of animals.py (%d)' % len(AN.SPEC) + ('' if set(la) == set(AN.SPEC) else ': %s' % sorted(set(la) ^ set(AN.SPEC))))
ros = {a['id'] for a in roster['animals']}
check(all(a['roster'] in ros for a in AN.SPEC.values()), 'every animal points to a roster animal (%s)' % ', '.join(sorted({a['roster'] for a in AN.SPEC.values()})))
check(all(set(a['clips']) >= {'idle', 'walk'} and set(a['clips']) & {'graze', 'sniff', 'peck'} for a in AN.SPEC.values()), 'every animal has idle, walk and graze / sniff / peck')
for key, path, spec in (('props', os.path.join(P, 'out', 'props', 'catalogue.json'), PR.SPEC), ('animals', os.path.join(P, 'out', 'animals', 'catalogue.json'), AN.SPEC)):
    if not os.path.exists(path): print('skip  %s catalogue not built (%s)' % (key, path)); continue
    cat = {e['id']: e for e in json.load(open(path))[key]}; lib = L['library'][key]
    check(set(cat) == set(spec), '%s catalogue has every %s' % (key, key[:-1]))
    bad = [k for k, e in cat.items() if k in lib and lib[k]['lod_tris'] != e['lod_tris']]
    check(not bad, '%s: library LOD triangle counts match the catalogue%s' % (key, '' if not bad else ' (not: %s)' % bad))
    check(all(e['lod_tris'][1] < e['lod_tris'][0] for e in cat.values()), '%s: LOD1 has fewer triangles than LOD0' % key)
    if key == 'props':
        lim = 11000
        check(all(e['lod_tris'][0] <= lim for e in cat.values()), '%s: LOD0 at most %d triangles (largest %s %d)' % (key, lim, *max(((k, e['lod_tris'][0]) for k, e in cat.items()), key=lambda x: x[1])))
    else:                                       # each animal has its own budget (animals.py max_tris: 12k cattle / horse, 8k goat, dog, calf, 4k hen)
        over = [(k, e['lod_tris'][0], spec[k].get('max_tris', 8000)) for k, e in cat.items() if k in spec and e['lod_tris'][0] > spec[k].get('max_tris', 8000)]
        check(not over, '%s: LOD0 within each animal\'s triangle budget (%s)' % (key, ', '.join('%s %d/%d' % (k, e['lod_tris'][0], spec[k].get('max_tris', 8000)) for k, e in cat.items() if k in spec)) + ('' if not over else ': over %s' % over))
        check(all(e['lod_tris'][1] <= 0.4 * e['lod_tris'][0] for e in cat.values()), '%s: LOD1 about a third of LOD0' % key)
    for k, e in cat.items():
        if k not in lib: continue
        w, d = e['footprint_m']; b = lib[k]['box']
        check(abs((b[2] - b[0]) - w) < 0.06 and abs((b[3] - b[1]) - d) < 0.06, '%s %s: library footprint %.2f x %.2f = catalogue %.2f x %.2f' % (key, k, b[2] - b[0], b[3] - b[1], w, d))
        check(os.path.exists(os.path.join(REPO, e['file'])), '%s %s: %s exists' % (key, k, e['file']))
    if key == 'animals':
        for k, e in cat.items(): check(set(e['clips']) == set(AN.SPEC[k]['clips']) and all(c['frames'] > 1 and c['loop'] == (n not in AN.ONCE) for n, c in e['clips'].items()), 'animal %s: clips %s built' % (k, ', '.join(e['clips'])))
        bad = ['%s %s %.0f mm' % (k, n, c['slip_mm']) for k, e in cat.items() for n, c in e['clips'].items() if c.get('slip_mm', 0) > 15]
        check(not bad, 'animals: feet on the ground stay in place at the clip speed' + ('' if not bad else ': %s' % bad))

# ---- sets and zones
lib = {**lp, **la}; zones = L['zones']; sets = L['sets']
bad = [(n, m['id']) for n, s in sets.items() for m in s['members'] if m['id'] not in lib]
check(not bad, 'every set member is in the library' + ('' if not bad else ': %s' % bad[:5]))
bad = [(n, m['id'], m['clip']) for n, s in sets.items() for m in s['members'] if m.get('clip') and (m['id'] not in AN.SPEC or m['clip'] not in AN.SPEC[m['id']]['clips'])]
check(not bad, 'every animal member asks for a clip the animal has' + ('' if not bad else ': %s' % bad[:5]))
bad = [(n, m['id']) for n, s in sets.items() for m in s['members'] if m['id'] in AN.SPEC and not m.get('clip')]
check(not bad, 'every animal member names its clip' + ('' if not bad else ': %s' % bad[:5]))
zsets = lambda z: list(z['sets']) + list(z.get('hawker_sets', {}))
used = {k for z in zones.values() for k in zsets(z)}
check(not [k for z in zones.values() for k in zsets(z) if k not in sets], 'every zone set exists')
check(used == set(sets), 'every set is used by a zone' + ('' if used == set(sets) else ': not %s' % sorted(set(sets) - used)))
W = TB.load_world(); kinds = {str(s.get('kind')) for s in TB.all_settlements(W)} | set(LP.VILLAGES) | {'city'}
check(all(k in kinds for z in zones.values() for k in z['settlements']), 'zone settlement kinds are settlement kinds of the world')
check(all(k in kinds for k in L['density']), 'density kinds are settlement kinds')
want = {'house_front', 'courtyard', 'market_street', 'well_square', 'gate', 'field_edge', 'river_bank', 'school_of_arms'}
check(want <= set(zones), 'zones: house fronts, courtyards, market street, well squares, gates, fields, river bank, school of arms')
bad = [(k, z) for k, sp in list(PR.SPEC.items()) + list(AN.SPEC.items()) for z in sp['zones'] if z not in zones]
check(not bad, 'props and animals only name zones of life.json' + ('' if not bad else ': %s' % bad[:5]))
for zid, z in zones.items():
    ids = {m['id'] for n in zsets(z) for m in sets[n]['members']}
    missing = [i for i in ids if zid not in (PR.SPEC.get(i) or AN.SPEC.get(i))['zones']]
    check(not missing, 'zone %s: its things list it as a zone they belong to%s' % (zid, '' if not missing else ' (not: %s)' % missing))

# ---- placements on real settlements, checked with our own geometry
RV = TB.rivers(W); RDS = TB.roads(W); K = L['keep_clear']
def corners(e, pos, rot):                                                  # front towards -y; forward(rot) = (sin, -cos)
    x0, y0, x1, y1 = e['box']; c, s = math.cos(rot), math.sin(rot); out = []
    for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1), ((x0 + x1) / 2, y0), ((x0 + x1) / 2, y1), (x0, (y0 + y1) / 2), (x1, (y0 + y1) / 2), ((x0 + x1) / 2, (y0 + y1) / 2)):
        out.append((pos[0] + x * c - y * s, pos[1] + x * s + y * c))
    return out
def segd(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L2 = dx * dx + dy * dy; t = 0 if L2 == 0 else max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2))
    return math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy)
def inside_rect_local(p, o, ax, ay, a0, a1, b0, b1):
    u = (p[0] - o[0]) * ax[0] + (p[1] - o[1]) * ax[1]; v = (p[0] - o[0]) * ay[0] + (p[1] - o[1]) * ay[1]; return a0 < u < a1 and b0 < v < b1

pick = ['hastinapura', 'varanavata', 'kumbha_grama', 'hastina_ghat', 'kuru_goshtha', 'mathura']
ST = {s['id']: s for s in TB.all_settlements(W)}
for sid in pick:
    if sid not in ST: check(False, 'settlement %s in the world' % sid); continue
    s = ST[sid]; items = TB.settlement_plan(s, RV)
    A = LP.plan(s, items=items, RV=RV, roads=RDS, world=W, rules=L); B_ = LP.plan(s, items=items, RV=RV, roads=RDS, world=W, rules=L)
    check(A == B_, '%s: the same placements twice (%d things)' % (sid, len(A)))
    byz = {}
    for p in A: byz[p['zone']] = byz.get(p['zone'], 0) + 1
    kind = str(s.get('kind')); exp = [z for z, Z in L['zones'].items() if kind in Z['settlements'] and z not in ('river_bank', 'school_of_arms')]
    if kind in TB.WALLED: exp = [z for z in exp if z != 'village']
    check(all(byz.get(z, 0) > 0 for z in exp), '%s (%s): things in every zone it has: %s' % (sid, kind, ', '.join('%s %d' % (z, byz.get(z, 0)) for z in exp)))
    check(all(p['id'] in lib and p['type'] == ('animal' if p['id'] in la else 'prop') and 0 <= p['rot'] < 2 * math.pi + 1e-6 and abs(p['yaw_deg'] - TB.unity_yaw_deg(p['rot'])) < 0.05 for p in A),
          '%s: ids, types, rotations and Unity yaw are right' % sid)
    cx, cy = s['pos_km'][0] * 1000, s['pos_km'][1] * 1000; reach = TB.settlement_radius_m(s) + 500
    roads = [(( a[0] * 1000, a[1] * 1000), (b[0] * 1000, b[1] * 1000), w / 2) for _, pts, w, _ in RDS for a, b in zip(pts, pts[1:]) if segd((cx, cy), (a[0] * 1000, a[1] * 1000), (b[0] * 1000, b[1] * 1000)) < reach]
    gates = [(it[1], it[2]) for it in items if it[0] == 'gate']
    lots = [it[1] for it in items if it[0] == 'lot']; lanes = []
    for b in lots:
        for nb in lots:
            if abs(nb[0] - b[2] - 9.0) < 0.5 and abs(nb[1] - b[1]) < 0.5: m = (b[2] + nb[0]) / 2; lanes.append((m - 2.2, b[1], m + 2.2, b[3]))
            if abs(nb[1] - b[3] - 9.0) < 0.5 and abs(nb[0] - b[0]) < 0.5: m = (b[3] + nb[1]) / 2; lanes.append((b[0], m - 2.2, b[2], m + 2.2))
    walls = [(it[1], it[2]) for it in items if it[0] == 'wall']
    on_road = on_gate = on_lane = on_wall = wet = 0
    for p in A:
        C = corners(lib[p['id']], p['pos'], p['rot'])
        if any(segd(q, a, b) < h for q in C for a, b, h in roads): on_road += 1
        for (g, rot) in gates:
            fx, fy = math.sin(rot), -math.cos(rot); sx, sy = math.cos(rot), math.sin(rot)
            if any(inside_rect_local(q, g, (sx, sy), (fx, fy), -7.0, 7.0, -90.0, 70.0) for q in C): on_gate += 1; break
        if any(l[0] < q[0] < l[2] and l[1] < q[1] < l[3] for q in C for l in lanes): on_lane += 1
        if any(segd(q, a, b) < TB.WALL_BASE_M / 2 for q in C for a, b in walls): on_wall += 1
        if any(TB.wet_m(q[0], q[1], 0.5, RV) for q in C): wet += 1
    check(on_road == 0, '%s: nothing on a road (%d road pieces near)' % (sid, len(roads)) + ('' if not on_road else ': %d things' % on_road))
    check(on_gate == 0, '%s: nothing in a gate passage or its approach (%d gates)' % (sid, len(gates)) + ('' if not on_gate else ': %d things' % on_gate))
    check(on_lane == 0, '%s: the middle 4.4 m of every street between blocks is free (%d streets)' % (sid, len(lanes)) + ('' if not on_lane else ': %d things' % on_lane))
    check(on_wall == 0, '%s: nothing on the town wall' % sid + ('' if not on_wall else ': %d things' % on_wall))
    check(wet == 0, '%s: nothing in river water' % sid + ('' if not wet else ': %d things' % wet))
    spots = {}
    dup = 0
    for p in A:
        k = (round(p['pos'][0] / 0.25), round(p['pos'][1] / 0.25))
        if k in spots: dup += 1
        spots[k] = 1
    check(dup == 0, '%s: no two things on the same spot' % sid)

print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
