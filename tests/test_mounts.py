"""Checks of the mounts and vehicles file (no engine, no Blender):  python tests/test_mounts.py

- game/items/mounts.json is valid JSON and passes game/schema/mounts.schema.json (when the jsonschema module is there)
- ids unique; chapters, prices and ownership agree; seats match the crew list; off-road is never faster than road
- every animal is in the roster, every place is in regions.json, at least one shop is open by the buy chapter
- the reference numbers of doc 02 and doc 04 still hold (chariot 40 / 25 km/h, gallop 50, ox-cart 10, prices 40 / 60 / 140)
- period rules: no stirrups, built saddles, horseshoes, horse collars or coins in the gear
- docs/design/09-mounts-and-vehicles.md names every kind"""
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

M = load('game', 'items', 'mounts.json')
S = load('game', 'schema', 'mounts.schema.json')
roster = load('game', 'characters', 'roster.json')
world = load('game', 'world', 'regions.json')
kinds = M['kinds']; by_id = {k['id']: k for k in kinds}

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(M), key=lambda e: list(e.path))
    check(not errs, 'mounts.json passes mounts.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

ids = [k['id'] for k in kinds]
check(len(ids) == len(set(ids)), '%d kinds, ids all different' % len(ids))
check(all(re.match(r'^(mount|veh)_[a-z0-9_]{2,40}$', i) for i in ids), 'ids start with mount_ or veh_')
check(all(i.startswith('veh_') == (k['kind'] in ('chariot', 'cart', 'boat')) for i, k in by_id.items()), 'veh_ is used exactly for chariots, carts and boats')

animals = {a['id'] for a in roster['animals']}
regions = {r['id']: r for r in world['regions']}
places = {}
for r in world['regions']:
    for s in r.get('settlements', []): places[s['id']] = r
    for p in r.get('poi', []): places[p['id']] = r
heroes = {'p_sainik', 'p_bhanu', 'p_vasanti'}
roster_ids = {c['id'] for c in roster['characters']}
check(heroes <= roster_ids, 'the three heroes are in the roster')

for k in kinds:
    i = k['id']; sp = k['speed_kmh']; bad = []
    if not (1 <= k['chapter'] <= 18): bad.append('chapter out of 1..18')
    bc = k['buy_chapter']
    if k['ownable']:
        if k['price_nishka'] is None or bc is None: bad.append('ownable but no price or buy chapter')
        elif bc < k['chapter']: bad.append('bought (ch%d) before it can be used (ch%d)' % (bc, k['chapter']))
        if not k['sold_at']: bad.append('ownable but sold nowhere')
    else:
        if k['price_nishka'] is not None or bc is not None: bad.append('not ownable but has a price or buy chapter')
    if 'road' in sp and 'offroad' in sp and sp['offroad'] > sp['road']: bad.append('faster off the road than on it')
    if 'crew' in k and len(k['crew']) > k['seats']: bad.append('crew list longer than the seats')
    if k['kind'] in ('chariot', 'cart') and k['seats'] != len(k['crew']): bad.append('seats %d but crew %d' % (k['seats'], len(k['crew'])))
    a = k.get('animal') or (k.get('draft') or {}).get('animal')
    if k['kind'] != 'boat' and a not in animals: bad.append('animal %r not in roster animals' % a)
    team = (k.get('draft') or {}).get('team_default')
    if team is not None and (team not in by_id or by_id[team]['kind'] != 'horse'): bad.append('team_default %r is not a horse kind' % team)
    for c in k.get('carries', []):
        if c not in by_id: bad.append('carries unknown %r' % c)
    for p in k['sold_at']:
        if p not in places: bad.append('sold_at %r not a settlement or POI of regions.json' % p)
    for r in k['found_in']:
        if r not in regions: bad.append('found_in %r not a region of regions.json' % r)
    if k['ownable'] and bc is not None:
        open_by = [p for p in k['sold_at'] if p in places and places[p].get('unlock_chapter', 1) <= bc]
        if not open_by: bad.append('no shop is open by the buy chapter %d' % bc)
    if not set(k['heroes']) <= heroes: bad.append('unknown hero')
    words = ' '.join(k['gear'] + [k['name']]).lower()
    for w in ('stirrup', 'saddle', 'horseshoe', 'shoe', 'collar', 'coin', 'temple'):
        if w in words: bad.append('period rule: %r in gear or name' % w)
    check(not bad, '%-22s %-8s ch%-2s %s' % (i, k['kind'], k['chapter'], '; '.join(bad) if bad else 'fine'))

def g(i, *path):
    v = by_id.get(i, {})
    for p in path: v = v.get(p, {}) if isinstance(v, dict) else {}
    return v
check(g('veh_chariot_two', 'speed_kmh', 'road') == 40 and g('veh_chariot_two', 'speed_kmh', 'offroad') == 25, 'two-horse chariot 40 km/h on roads, 25 off them (doc 04 B12)')
check(g('mount_horse_sindhu', 'speed_kmh', 'road') == 50, 'reference horse gallops at 50 km/h (doc 04 B12)')
check(g('veh_cart_bullock', 'speed_kmh', 'road') == 10, 'ox-cart 10 km/h (doc 04 B12)')
ganga_normal_kmh = 4.3
boat = g('veh_boat_river', 'speed_kmh', 'still_water')
check(isinstance(boat, (int, float)) and 12 <= boat + ganga_normal_kmh <= 18, 'river boat with the Ganga current is about 15 km/h (doc 04 B12): %.1f' % ((boat or 0) + ganga_normal_kmh))
check(g('mount_horse_sindhu', 'price_nishka') == 40, 'a horse from the north-west costs 40 nishka (doc 02 B8)')
two = by_id.get('veh_chariot_two', {})
team_price = by_id.get(two.get('draft', {}).get('team_default'), {}).get('price_nishka') or 0
check(two.get('price_nishka') == 60 and two.get('price_nishka', 0) + 2 * team_price == 140, 'two-horse chariot 60 nishka, 140 with its horses (doc 02 B8)')
check(min((k['buy_chapter'] for k in kinds if k['kind'] == 'chariot' and k['ownable']), default=99) <= 6, 'a chariot can be bought by chapter 5 or 6 (doc 02 B8 target)')

doc_path = os.path.join(REPO, 'docs', 'design', '09-mounts-and-vehicles.md')
if os.path.exists(doc_path):
    doc = open(doc_path, encoding='utf-8').read()
    missing = [i for i in ids if i not in doc]
    check(not missing, 'doc 09 names every kind' + ('' if not missing else ': ' + ', '.join(missing)))
    check('## Sources' in doc, 'doc 09 ends with a Sources section')
else:
    check(False, 'docs/design/09-mounts-and-vehicles.md exists')

print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
