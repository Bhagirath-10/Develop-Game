"""Checks of the mission places and the kingdom list (no engine):  python tests/test_locations.py

game/world/locations.json (doc 07 decision 5: loc_<id> -> settlement or poi of regions.json + offset in metres)
- passes game/schema/locations.schema.json; ids unique
- every anchor (at.settlement / at.poi) exists in game/world/regions.json
- every point (anchor pos_km + offset) is inside a map of the world and on a tile; offsets are sane
  (town places anchored to a town or city of 0.3 km or more lie inside it; nothing is more than 3 km from its anchor)
- fords of the heartland lie by a river
- every loc_ id named by game/missions, game/items and game/world is in the file, and the chapters of each
  place cover every mission that uses it
game/world/kingdoms.json (one list that joins orgs, factions, colours and regions)
- passes game/schema/kingdoms.schema.json; ids and aliases unique
- every region, capital, war camp and ruler id exists; chapter ranges are ordered
- every roster faction belongs to exactly one kingdom; every mission org and kingdom id and every
  population.json law kingdom is known; colour sets are ambient colour ids of the roster
- every region of regions.json is held by exactly one kingdom in every chapter, and that agrees with
  the law of population.json"""
import glob, json, math, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

def short(xs, n=8):
    xs = list(xs)
    return '' if not xs else ': ' + ', '.join(map(str, xs[:n])) + (' ...' if len(xs) > n else '')

def schema_check(doc, schema_file, label):
    try:
        import jsonschema
    except ImportError:
        print('skip  jsonschema module not installed; %s not checked against its schema' % label); return
    S = load('game', 'schema', schema_file)
    jsonschema.Draft202012Validator.check_schema(S)
    check(True, '%s is a valid JSON Schema (2020-12)' % schema_file)
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(doc), key=lambda e: list(e.path))
    check(not errs, '%s passes %s' % (label, schema_file) + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message[:140]) for e in errs[:8]))

W = load('game', 'world', 'regions.json')
LOC = load('game', 'world', 'locations.json')
KD = load('game', 'world', 'kingdoms.json')
roster = load('game', 'characters', 'roster.json')
pop_p = os.path.join(REPO, 'game', 'world', 'population.json')
POP = load('game', 'world', 'population.json') if os.path.exists(pop_p) else None

settlements, pois, region_of = {}, {}, {}
for r in W['regions']:
    for s in r.get('settlements', []): settlements[s['id']] = s; region_of[('s', s['id'])] = r['id']
    for p in r.get('poi', []): pois[p['id']] = p; region_of[('p', p['id'])] = r['id']
maps = {m['id']: m['bbox_km'] for m in W['map'].get('maps', [])}
tile_km = W['map'].get('tile_km', 1)
tiles = {(t['x'], t['y']) for t in W['tiles']}

# ---------------------------------------------------------------- locations
print('-- locations.json')
schema_check(LOC, 'locations.schema.json', 'locations.json')
L = LOC['locations']
ids = [l['id'] for l in L]
check(len(ids) == len(set(ids)), '%d location ids, all different' % len(ids) + short(sorted({i for i in ids if ids.count(i) > 1})))

bad_at, pos = [], {}
for l in L:
    at = l['at']
    if 'settlement' in at and at['settlement'] in settlements: base = settlements[at['settlement']]
    elif 'poi' in at and at['poi'] in pois: base = pois[at['poi']]
    else: bad_at.append('%s -> %s' % (l['id'], at)); continue
    e, n = l['offset_m']
    pos[l['id']] = (base['pos_km'][0] + e / 1000.0, base['pos_km'][1] + n / 1000.0, base, l)
check(not bad_at, 'every anchor is a settlement or poi of regions.json' + short(bad_at))

def in_map(x, y):
    return any(b[0] <= x <= b[2] and b[1] <= y <= b[3] for b in maps.values())
def on_tile(x, y):
    tx, ty = int(math.floor(x / tile_km)), int(math.floor(y / tile_km))
    return (tx, ty) in tiles or (min(tx, ty) >= 0 and ((tx - (x / tile_km == tx and tx > 0)), ty) in tiles)
outside = ['%s (%.2f, %.2f km)' % (i, x, y) for i, (x, y, b, l) in sorted(pos.items()) if not in_map(x, y)]
check(not outside, 'every place is inside a map of the world' + short(outside))
notile = ['%s (%.2f, %.2f km)' % (i, x, y) for i, (x, y, b, l) in sorted(pos.items()) if not on_tile(x, y)]
check(not notile, 'every place is on a tile of regions.json' + short(notile))
TOWN = {'palace', 'house', 'shop', 'hall', 'gate', 'stable'}
loose = []
for i, (x, y, b, l) in sorted(pos.items()):
    d = math.hypot(*l['offset_m'])
    if 'settlement' in l['at'] and l['kind'] in TOWN and isinstance(b.get('size'), (int, float)) and b['size'] >= 0.3 and d > b['size'] * 500 * 1.1:
        loose.append('%s %.0f m from the centre of %s (radius %.0f m)' % (i, d, b['id'], b['size'] * 500))
check(not loose, 'town places (palace, house, shop, hall, gate, stable) anchored to a town or city lie inside it' + short(loose, 5))
far = ['%s %.0f m' % (i, math.hypot(*l['offset_m'])) for i, (x, y, b, l) in sorted(pos.items()) if math.hypot(*l['offset_m']) > 3000]
check(not far, 'no place is more than 3 km from its anchor' + short(far))

def seg_dist(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay; L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - ax - t * dx, py - ay - t * dy)
rivers = [r['points'] for r in W['features']['rivers']]
hb = maps.get('heartland', [0, 0, 1e9, 1e9])
dry = []
for i, (x, y, b, l) in sorted(pos.items()):
    if l['kind'] == 'ford' and hb[0] <= x <= hb[2] and hb[1] <= y <= hb[3]:
        d = min(seg_dist((x, y), a, c) for pts in rivers for a, c in zip(pts, pts[1:]))
        if d > 0.5: dry.append('%s %.0f m from a river' % (i, d * 1000))
check(not dry, 'every ford of the heartland lies within 500 m of a river' + short(dry))

# loc_ ids named by the game data
R = re.compile(r'loc_[a-z0-9_]+')
def mission_window(m):
    if m.get('chapter'): return m['chapter'], m['chapter']
    lo, hi = 1, 18
    for q in (m.get('availability') or {}).get('requires', []):
        if q.get('type') == 'chapter_at_least': lo = max(lo, q['value'])
        if q.get('type') == 'mission_passed' and re.match(r'ch\d\d_', q.get('mission', '')): lo = max(lo, int(q['mission'][2:4]))
        if q.get('type') == 'not':
            for o in q.get('of', []):
                if o.get('type') == 'chapter_at_least': hi = min(hi, o['value'] - 1)
    return lo, hi
known = set(ids); byid = {l['id']: l for l in L}
missing, badch, used = {}, [], set()
for f in sorted(glob.glob(os.path.join(REPO, 'game', 'missions', '*.json'))):
    txt = open(f, encoding='utf-8').read(); m = json.loads(txt); lo, hi = mission_window(m)
    for i in sorted(set(R.findall(txt))):
        used.add(i)
        if i not in known: missing.setdefault(i, []).append(os.path.basename(f)); continue
        ch = byid[i]['chapters']
        if not ch or not (ch[0] <= lo and hi <= ch[1] if m.get('chapter') else ch[0] <= hi and lo <= ch[1]):
            badch.append('%s %s vs %s %s-%s' % (i, ch, m['id'], lo, hi))
others = [p for p in glob.glob(os.path.join(REPO, 'game', '**', '*.json'), recursive=True)
          if os.sep + 'missions' + os.sep not in p and not p.endswith('locations.json') and os.sep + 'schema' + os.sep not in p]
for f in sorted(others):
    for i in sorted(set(R.findall(open(f, encoding='utf-8').read()))):
        used.add(i)
        if i not in known: missing.setdefault(i, []).append(os.path.relpath(f, REPO))
check(not missing, '%d loc_ ids named by missions, items and world files are all in locations.json' % len(used)
      + short('%s (%s)' % (k, ', '.join(v[:2])) for k, v in sorted(missing.items())))
check(not badch, 'the chapters of each place cover every mission that uses it' + short(badch, 5))
order = [l['id'] for l in L if l['chapters'] and l['chapters'][0] > l['chapters'][1]]
check(not order, 'chapter ranges are ordered (first <= last)' + short(order))
spare = sorted(known - used)
print('note  %d places not used by any mission yet%s' % (len(spare), short(spare)))

# ---------------------------------------------------------------- something stands there
# A hall, a camp, a stable, an arena or a shop that a mission plays in has to be more than a point on the map (the old dice hall was
# a bare wall, and every test passed).  In the data that means: a set piece at the place or beside it ("set", built by
# preview/src/game/scene_places.js), or something the mission itself puts there (spawn_prop).  DRESSED: built by other code.
print('-- places that have to look like what they are')
KINDS = ('hall', 'camp', 'arena', 'stable', 'shop')
DRESSED = {'school_of_arms': 'preview/src/school.js', 'kampilya': 'preview/src/land/towns.js: streets, stalls, walls',
           'levy_camp': 'preview/src/land/towns.js: tents', 'svayamvara_field': 'preview/src/land/towns.js: stands and ropes'}
src = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places.js'), encoding='utf-8').read()
mid = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places_mid.js'), encoding='utf-8').read()      # chapters 4 to 6
sets_late = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places_late.js'), encoding='utf-8').read()
sets_last = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places_last.js'), encoding='utf-8').read()
sets_e12 = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places_e12.js'), encoding='utf-8').read()
sets_lakes = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_places_lakes.js'), encoding='utf-8').read()
owl = open(os.path.join(REPO, 'preview', 'src', 'game', 'owl_tree.js'), encoding='utf-8').read()          # the night under the banyan (ch17)
room = open(os.path.join(REPO, 'preview', 'src', 'game', 'scene_rooms.js'), encoding='utf-8').read()          # halls, chambers, houses
made = set(re.findall(r'^  ([a-z][a-z0-9_]*): (?:\{|hall\(|room\()', src[src.index('export const SETS'):] + mid[mid.index('export const SETS_MID'):] + sets_lakes[sets_lakes.index('export const SETS_LAKES'):] + sets_late[sets_late.index('export const SETS_LATE'):] + sets_last[sets_last.index('export const SETS_LAST'):] + sets_e12[sets_e12.index('export const SETS_E12'):] + owl[owl.index('export const SETS_OWL'):] + room[room.index('export function rooms'):], re.M))
made |= set(re.findall(r'([a-z][a-z0-9_]*): [a-z]\w*Set\b', src[src.index('Object.assign(SETS'):].split('\n')[0]))          # one that has a file of its own (lac_tunnel.js)
named = {l['set'] for l in L if l.get('set')}
check(named <= made, '%d set pieces named by places are all made in scene_places.js' % len(named) + short(sorted(named - made)))
check(made <= named, 'every set piece of scene_places.js stands somewhere' + short(sorted(made - named)))
def beside(a, b, r):
    return a['at'] == b['at'] and math.hypot(a['offset_m'][0] - b['offset_m'][0], a['offset_m'][1] - b['offset_m'][1]) <= r
sets = [l for l in L if l.get('set')]
bare, later = [], set()
for f in sorted(glob.glob(os.path.join(REPO, 'game', 'missions', 'ch*.json'))):
    m = json.load(open(f, encoding='utf-8')); acts = [a for s in m['stages'] for a in s.get('on_enter', []) + s.get('on_exit', [])]
    put = [byid[a['location']] for a in acts if a['do'] == 'spawn_prop' and a.get('location') in byid]
    places = {o['location'] for s in m['stages'] for o in s.get('objectives', []) if o.get('location')} | {a['location'] for a in acts if a['do'] == 'spawn_npc' and a.get('location')}
    for i in sorted(places & known):
        l = byid[i]
        if l['kind'] not in KINDS or list(l['at'].values())[0] in DRESSED: continue
        if any(beside(l, q, 90 if q['kind'] == 'arena' else 30) for q in sets) or any(beside(l, q, 25) for q in put): continue
        if m['chapter'] <= 6: bare.append('%s in %s' % (i, m['id']))
        else: later.add(i)
check(not bare, 'chapters 1 to 6: every hall, camp, arena, stable and shop of a mission has something standing at it' + short(bare))
print('note  chapters 7 to 18: %d such places with nothing of their own in the data (the town or camp round them may do)%s' % (len(later), short(sorted(later))))

# ---------------------------------------------------------------- kingdoms
print('-- kingdoms.json')
schema_check(KD, 'kingdoms.schema.json', 'kingdoms.json')
K = KD['kingdoms']
kids = [k['id'] for k in K]
names = kids + [a for k in K for a in k.get('aliases', [])]
check(len(names) == len(set(names)), '%d kingdoms; ids and aliases all different' % len(K) + short(sorted({i for i in names if names.count(i) > 1})))
alias = {a: k['id'] for k in K for a in [k['id']] + k.get('aliases', [])}
region_ids = {r['id'] for r in W['regions']}
char_ids = {c['id'] for c in roster['characters']}
bad = ['%s: region %s' % (k['id'], r['id']) for k in K for r in k['regions'] if r['id'] not in region_ids]
check(not bad, 'every kingdom region is a region of regions.json' + short(bad))
bad = ['%s: capital %s' % (k['id'], k['capital']) for k in K if k['capital'] and k['capital'] not in settlements]
check(not bad, 'every capital is a settlement of regions.json' + short(bad))
bad = ['%s: capital %s in %s' % (k['id'], k['capital'], region_of[('s', k['capital'])]) for k in K
       if k['capital'] in settlements and k['regions'] and region_of[('s', k['capital'])] not in {r['id'] for r in k['regions']}]
check(not bad, 'every capital lies in a region its kingdom holds (when it holds any)' + short(bad))
bad = ['%s: camp %s' % (k['id'], k['war']['camp']) for k in K if k['war']['camp'] and k['war']['camp'] not in settlements]
check(not bad, 'every war camp is a settlement of regions.json' + short(bad))
bad = ['%s: ruler %s' % (k['id'], r['id']) for k in K for r in k['rulers'] if r['id'] not in char_ids]
bad += ['%s: roster id %s' % (k['id'], r) for k in K for r in k.get('roster_ids', []) if r not in char_ids]
check(not bad, 'every ruler and roster id is a character of roster.json' + short(bad))
bad = ['%s: %s %s-%s' % (k['id'], r['id'], r['from'], r['to']) for k in K for r in k['regions'] + k['rulers'] if r['from'] > r['to']]
check(not bad, 'region and ruler chapter ranges are ordered' + short(bad))
side_bad = [k['id'] for k in K if k['war']['side'] in ('kaurava', 'pandava') and not k['war']['camp']]
check(not side_bad, 'every kingdom on a side of the war has a war camp' + short(side_bad))

owners = {}
for k in K:
    for f in k['factions']: owners.setdefault(f, []).append(k['id'])
factions = sorted({c['faction'] for c in roster['characters']})
bad = ['%s -> %s' % (f, owners.get(f, 'none')) for f in factions if len(owners.get(f, [])) != 1]
check(not bad, '%d roster factions each belong to exactly one kingdom' % len(factions) + short(bad))
unused_f = sorted(set(owners) - set(factions))
check(not unused_f, 'every kingdom faction id is used by the roster' + short(unused_f))
orgs = {o for k in K for o in k['orgs']} | set(alias)
mschema = load('game', 'schema', 'mission.schema.json')
org_enum = set(mschema.get('$defs', {}).get('org_id', {}).get('enum', []))
mission_orgs = set()
for f in glob.glob(os.path.join(REPO, 'game', 'missions', '*.json')):
    for k, v in re.findall(r'"(org|kingdom)"\s*:\s*"([a-z_]+)"', open(f, encoding='utf-8').read()): mission_orgs.add(v)
bad = sorted((org_enum | mission_orgs) - orgs)
check(not bad, '%d org ids of the mission schema and missions are known to the kingdom list' % len(org_enum | mission_orgs) + short(bad))
amb = {x for a in roster.get('ambient', []) + roster.get('animals', []) for x in a.get('regions', [])}
bad = ['%s: %s' % (k['id'], k['colour_set']) for k in K if k['colour_set'] and k['colour_set'] not in amb]
check(not bad, 'every colour set is an ambient colour id of the roster' + short(bad))

holder = {}
for k in K:
    for r in k['regions']:
        for c in range(r['from'], r['to'] + 1): holder.setdefault((r['id'], c), []).append(k['id'])
gaps = ['%s ch%d' % (r, c) for r in sorted(region_ids) for c in range(1, 19) if (r, c) not in holder]
dbl = ['%s ch%d: %s' % (r, c, '+'.join(v)) for (r, c), v in sorted(holder.items()) if len(v) > 1]
check(not gaps, 'every region is held by a kingdom in every chapter' + short(gaps))
check(not dbl, 'no region is held by two kingdoms in the same chapter' + short(dbl))
if POP:
    bad = []
    for rid, pr in POP.get('regions', {}).items():
        for law in pr.get('law', []):
            kid = alias.get(law['kingdom'])
            if not kid: bad.append('%s: unknown kingdom %s' % (rid, law['kingdom'])); continue
            for c in range(law['from'], law['to'] + 1):
                if holder.get((rid, c)) != [kid]: bad.append('%s ch%d: law %s, list %s' % (rid, c, kid, holder.get((rid, c))))
    check(not bad, 'the law of population.json agrees with the regions of the kingdom list' + short(bad, 5))

print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
