"""Checks of the living world population file (no engine, no Blender):  python tests/test_population.py

- game/world/population.json is valid JSON and passes game/schema/population.schema.json (when the jsonschema module is there)
- 12 slots of two hours cover the day; zone ids unique; every region of regions.json has zones, every settlement is a zone place
- every ambient id (zones, chapter changes, drivers, crews) exists in the roster and is allowed in the zone's roster regions
- weights are whole percents that add up to 100 when people are there (d > 0), and nobody is there when d is 0
- every ambient type of the roster has a profile; a type is only in a slot when one of its schedules has it outside
- scenarios: every roster scenario is in the list, every block scenario exists, zone kinds use known scenarios
- animals, legendary animals, road and river traffic point to real roster animals, places, roads, rivers and mounts
- crowd caps agree with doc 01 2.6 and doc 08 C12.7; period words (temple, coin, stirrup) are not used as names
- docs/design/12-living-world.md names the file and every zone kind"""
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

P = load('game', 'world', 'population.json')
S = load('game', 'schema', 'population.schema.json')
roster = load('game', 'characters', 'roster.json')
world = load('game', 'world', 'regions.json')
mounts = load('game', 'items', 'mounts.json')

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(P), key=lambda e: list(e.path))
    check(not errs, 'population.json passes population.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

AMB = {a['id']: a for a in roster['ambient']}
ANI = {a['id']: a for a in roster['animals']}
REG = {r['id']: r for r in world['regions']}
zones = P['zones']; ZK = P['zone_kinds']
def short(xs, n=6): return '' if not xs else ': ' + ', '.join(map(str, list(xs)[:n])) + (' ...' if len(xs) > n else '')

# --- time grid
sl = P['slots']
check([(s['slot'], s['from'], s['to']) for s in sl] == [(i, 2 * i, 2 * i + 2) for i in range(12)], '12 slots of two hours from 00:00 to 24:00')

# --- regions and zones
ids = [z['id'] for z in zones]
check(len(ids) == len(set(ids)), '%d zones, ids all different' % len(ids))
check(set(P['regions']) == set(REG), 'population regions = the %d regions of regions.json' % len(REG))
bad = [z['id'] for z in zones if z['region'] not in REG]
check(not bad, 'every zone names a known region' + short(bad))
bad = [z['id'] for z in zones if z['kind'] not in ZK]
check(not bad, 'every zone kind is described in zone_kinds' + short(bad))
places = {rid: {s['id'] for s in r['settlements']} | {p['id'] for p in r['poi']} for rid, r in REG.items()}
bad = [z['id'] for z in zones if z['place'] is not None and z['place'] not in places[z['region']]]
check(not bad, 'every zone place is a settlement or POI of its own region' + short(bad))
covered = {z['place'] for z in zones}
missing = [s['id'] for r in REG.values() for s in r['settlements'] if s['id'] not in covered]
check(not missing, 'every settlement of regions.json has at least one zone' + short(missing))
missing = [rid for rid in REG if not any(z['region'] == rid and z['place'] is None and z['kind'] == P['regions'][rid]['wild_kind'] for z in zones)]
check(not missing, 'every region has a wild zone of its wild kind' + short(missing))
ferries = [p['id'] for r in REG.values() for p in r['poi'] if p['kind'] == 'ferry']
check(all(f in covered for f in ferries), 'every ferry or ford point (%d) has a zone' % len(ferries))
bad = [z['id'] for z in zones if 'active_chapters' in z and not (z['active_chapters'][0] <= z['active_chapters'][1])]
check(not bad, 'active chapters run forwards' + short(bad))
kingdoms = {t for a in AMB.values() for t in a['regions']}
bad = ['%s:%s' % (rid, l['kingdom']) for rid, r in P['regions'].items() for l in r['law'] if l['kingdom'] not in kingdoms or l['from'] > l['to']]
check(not bad, 'every law kingdom is a roster region and its chapters run forwards' + short(bad))
bad = [rid for rid, r in P['regions'].items() if any(a['to'] >= b['from'] for a, b in zip(r['law'], r['law'][1:]))]
check(not bad, 'law periods of a region do not overlap' + short(bad))

def tokens(z): return set(z.get('roster_regions') or P['regions'][z['region']]['roster_regions'])
def allowed_amb(aid, z): return bool(set(AMB[aid]['regions']) & tokens(z))
def allowed_ani(aid, z): return bool(set(ANI[aid]['regions']) & tokens(z))

# --- weights
unknown, notallowed, badsum, ghosts = set(), [], [], []
for z in zones:
    for i, s in enumerate(z['slots']):
        for aid in s['w']:
            if aid not in AMB: unknown.add(aid)
            elif not allowed_amb(aid, z): notallowed.append('%s/%s' % (z['id'], aid))
        if s['d'] > 0 and sum(s['w'].values()) != 100: badsum.append('%s slot %d = %d' % (z['id'], i, sum(s['w'].values())))
        if s['d'] == 0 and s['w']: ghosts.append('%s slot %d' % (z['id'], i))
used = {aid for z in zones for s in z['slots'] for aid in s['w']}
check(not unknown, 'every ambient id in the zones (%d types) exists in roster.json' % len(used) + short(sorted(unknown)))
check(not notallowed, 'every ambient type is allowed in the roster regions of its zone' + short(sorted(set(notallowed))))
check(not badsum, 'weights of every slot with people add up to 100' + short(badsum))
check(not ghosts, 'a slot with density 0 lists nobody' + short(ghosts))

# --- schedules and profiles
blocks = set(P['blocks']); OUT = {b for b, v in P['blocks'].items() if v['outside']}
bad = [k for k, v in P['schedules'].items() if len(v) != 12 or not set(v) <= blocks]
check(not bad, '%d schedules of 12 known blocks' % len(P['schedules']) + short(bad))
check(set(P['ambient_profiles']) == set(AMB), 'every roster ambient type (%d) has exactly one profile' % len(AMB) + short(sorted(set(AMB) ^ set(P['ambient_profiles']))))
bad = [a for a, p in P['ambient_profiles'].items() if not set(p['schedules']) <= set(P['schedules'])]
check(not bad, 'every profile uses known schedules' + short(bad))
HOMEY_OK = {'HOME'}
off = []
for z in zones:
    for i, s in enumerate(z['slots']):
        for aid in s['w']:
            if aid not in P['ambient_profiles']: continue
            bl = {P['schedules'][a][i] for a in P['ambient_profiles'][aid]['schedules']}
            if not (bl & (OUT | HOMEY_OK)): off.append('%s %s slot %d' % (z['id'], aid, i))
check(not off, 'nobody is placed in a slot where all of their schedules say SLEEP or OFF' + short(off))
guards = [a for a, p in P['ambient_profiles'].items() if p['temper'] == 'guard']
night_ok = all(any(P['schedules'][s][i] in OUT for a in guards for s in P['ambient_profiles'][a]['schedules']) for i in range(12))
check(bool(guards) and night_ok, 'guard shifts cover all 12 slots (no hour without a watch)')

# --- scenarios
SC = P['scenarios']
roster_sc = {sc for a in AMB.values() for sc in a['scenarios']}
check(roster_sc <= set(SC), 'every roster scenario (%d) is in the scenario list' % len(roster_sc) + short(sorted(roster_sc - set(SC))))
bad = [k for k, v in SC.items() if v['who'] != 'any' and not set(v['who']) <= set(AMB)]
check(not bad, 'every scenario user exists in the roster' + short(bad))
bad = [b for b, v in P['blocks'].items() for k in (v.get('scenario'), v.get('else')) if k and not k.startswith('@') and k not in SC]
check(not bad, 'every block scenario exists' + short(bad))
bad = ['%s/%s' % (k, s) for k, v in ZK.items() for s in v['scenario_points_per_ha'] if s not in SC]
check(not bad, 'zone kinds place only known scenarios' + short(bad))
needs = [a for a in AMB if not AMB[a]['scenarios']]
check(not needs, 'every ambient type has at least one scenario for its WORK block')

# --- animals
APAT = P['animal_activity']
bad = sorted({a for z in zones for a in z['animals']['w'] if a not in ANI})
check(not bad, 'every animal in the zones exists in roster.json' + short(bad))
bad = sorted({'%s/%s' % (z['id'], a) for z in zones for a in z['animals']['w'] if a in ANI and not allowed_ani(a, z)})
check(not bad, 'every animal is allowed in the roster regions of its zone' + short(bad))
bad = [z['id'] for z in zones if sum(z['animals']['w'].values()) != 100]
check(not bad, 'animal weights of every zone add up to 100' + short(bad))
check(set(APAT['by_animal']) == set(ANI), 'every roster animal (%d) has an activity pattern' % len(ANI) + short(sorted(set(ANI) ^ set(APAT['by_animal']))))
bad = [a for a, p in APAT['by_animal'].items() if p not in APAT['patterns']]
check(not bad, 'activity patterns exist' + short(bad))
bad = [a for a, (lo, hi) in APAT['group_size'].items() if a not in ANI or lo > hi]
check(not bad, 'group sizes name roster animals and run low to high' + short(bad))
L = P['legendary_animals']
bad = []
for g in L:
    if g['animal'] not in ANI: bad.append(g['id'] + ' animal')
    if g['region'] not in REG: bad.append(g['id'] + ' region'); continue
    if g['poi'] not in places[g['region']]: bad.append(g['id'] + ' poi')
    if g['from_chapter'] < REG[g['region']]['unlock_chapter']: bad.append(g['id'] + ' before its region opens')
    if ANI.get(g['animal'], {}).get('kind') not in ('wild', 'domestic'): bad.append(g['id'] + ' not a wild animal body')
check(not bad and len({g['id'] for g in L}) == len(L), '%d legendary animals with real animals, places and chapters' % len(L) + short(bad))
check(all(g['end'] == 'capture' for g in L if g['animal'].startswith('elephant')), 'elephants are captured, never killed (doc 09 C10: never owned or stolen)')

# --- chapter changes
mods = P['chapter_mods']; zone_ids = set(ids)
bad = []
for m in mods:
    for a in list(m.get('add', {})) + m.get('remove', []):
        if a not in AMB: bad.append('%s: %s' % (m['id'], a))
    for a in m.get('add_animals', {}):
        if a not in ANI: bad.append('%s: animal %s' % (m['id'], a))
    if 'chapters' in m and m['chapters'][0] > m['chapters'][1]: bad.append(m['id'] + ' chapters backwards')
    bad += ['%s: region %s' % (m['id'], r) for r in m.get('regions', []) if r not in REG]
    bad += ['%s: kind %s' % (m['id'], k) for k in m.get('zone_kinds', []) if k not in ZK]
    bad += ['%s: zone %s' % (m['id'], k) for k in m.get('zones', []) if k not in zone_ids]
check(not bad and len({m['id'] for m in mods}) == len(mods), '%d chapter and event changes name real types, regions, kinds and zones' % len(mods) + short(bad))
def targets(m):
    return [z for z in zones if (not m.get('regions') or z['region'] in m['regions'])
            and (not m.get('zone_kinds') or z['kind'] in m['zone_kinds']) and (not m.get('zones') or z['id'] in m['zones'])]
empty = [m['id'] for m in mods if not targets(m)]
check(not empty, 'every change hits at least one zone' + short(empty))
bad = sorted({'%s/%s/%s' % (m['id'], z['id'], a) for m in mods for z in targets(m) for a in m.get('add', {}) if a in AMB and not allowed_amb(a, z)})
check(not bad, 'types added by a change are allowed in every zone it hits' + short(bad))
bad = sorted({'%s/%s/%s' % (m['id'], z['id'], a) for m in mods for z in targets(m) for a in m.get('add_animals', {}) if a in ANI and not allowed_ani(a, z)})
check(not bad, 'animals added by a change are allowed in every zone it hits' + short(bad))
reach = used | {a for m in mods for a in m.get('add', {})}
check(set(AMB) <= reach, 'every roster ambient type appears somewhere (a zone or a change)' + short(sorted(set(AMB) - reach)))

# --- traffic
RT = P['road_traffic']; roads = {r['id'] for r in world['features']['roads']}
check(set(RT['road_class']) == roads, 'every named road (%d) has a traffic class' % len(roads) + short(sorted(set(RT['road_class']) ^ roads)))
check(set(RT['road_class'].values()) <= set(RT['classes']), 'road classes are described')
MK = {k['id']: k for k in mounts['kinds']}
want = {'carts': 'cart', 'chariots': 'chariot', 'riders': ('horse',), 'pack': 'pack'}
bad = []
for group, mix in RT['mix'].items():
    if sum(mix.values()) != 100: bad.append(group + ' mix != 100')
    for mid in mix:
        if mid not in MK: bad.append(mid); continue
        kind = MK[mid]['kind']; w = want[group]
        if (kind not in w) if isinstance(w, tuple) else (kind != w): bad.append('%s is a %s, not for %s' % (mid, kind, group))
check(not bad, 'traffic mixes use real mounts.json kinds of the right family and add up to 100' + short(bad))
bad = [m for m, rs in RT['region_only'].items() if m not in MK or not set(rs) <= set(REG)]
check(not bad, 'region-only vehicles name real kinds and regions' + short(bad))
bad = [a for a in list(RT['drivers'].values()) + list(P['river_traffic']['crews'].values()) if a not in AMB]
check(not bad, 'drivers and boat crews are roster ambient types' + short(bad))
bad = [c['id'] for c in RT['column_events'] if c['road'] not in roads or c['chapters'][0] > c['chapters'][1]]
check(not bad, 'army and caravan columns use named roads' + short(bad))
kr = RT['classes']['kings_road']['carts']
check(2 <= max(kr) <= 6 and max(kr[:2] + kr[10:]) < 1, "king's road: 2-6 carts per km by day, under 1 at night (doc 09 C8)")
RV = P['river_traffic']; rivers = {r['id'] for r in world['features']['rivers']}
check(set(RV['rivers']) == rivers, 'every river (%d) has a traffic line' % len(rivers) + short(sorted(set(RV['rivers']) ^ rivers)))
bad = [b for b in RV['boats'].values() if b not in MK or MK[b]['kind'] != 'boat']
check(not bad, 'river boats are boat kinds of mounts.json' + short(bad))
check(all(not any(v['dugout']) and not any(v['river_boat']) for v in RV['rivers'].values() if v['class'] == 'shallow'), 'no boats on the shallow rivers (Sarasvati, Drishadvati, Hiranvati)')

# --- crowd sizes (doc 01 2.6: PC 80-150, phone 25-40 animated near the player; doc 08 C12.7: 120 / 32)
pc, ph = P['platforms']['pc'], P['platforms']['phone']
check(80 <= pc['max_full_ai'] <= 150 and 25 <= ph['max_full_ai'] <= 40, 'full-AI people: PC %d (80-150), phone %d (25-40) as doc 01 2.6' % (pc['max_full_ai'], ph['max_full_ai']))
check(pc['max_full_ai'] == 120 and ph['max_full_ai'] == 32, 'same caps as the battle crowd of doc 08 C12.7 (120 / 32)')
check(all(ph[k] <= pc[k] for k in pc if isinstance(pc[k], (int, float)) and k not in ('ai_ms_per_frame',)), 'the phone never gets more than the PC')
check(pc['near_m'] < pc['mid_m'] < pc['far_m'] and ph['near_m'] < ph['mid_m'] < ph['far_m'], 'simulation rings grow outwards')
check(pc['spawn_ring_m'][1] < pc['despawn_m'] and ph['spawn_ring_m'][1] < ph['despawn_m'], 'people are spawned inside the despawn distance')
mk = [z for z in zones if z['kind'] == 'market']
check(all(z['slots'][5]['d'] > z['slots'][1]['d'] for z in mk), 'every market is fuller at 10-12 than at 02-04')

# --- period words (doc 03 Part 8)
names = ' '.join(list(SC) + list(ZK) + ids + [g['name'] for g in L]).lower()
bad = [w for w in ('temple', 'coin', 'stirrup', 'saddle', 'letter', 'idol') if w in names]
check(not bad, 'no temples, coins, stirrups, saddles, letters or idols in the names' + short(bad))

# --- the design document
doc_path = os.path.join(REPO, 'docs', 'design', '12-living-world.md')
if os.path.exists(doc_path):
    doc = open(doc_path, encoding='utf-8').read()
    check('game/world/population.json' in doc, 'doc 12 names game/world/population.json')
    miss = [k for k in ZK if '`%s`' % k not in doc]
    check(not miss, 'doc 12 names every zone kind' + short(miss))
else:
    check(False, 'docs/design/12-living-world.md exists')

print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
