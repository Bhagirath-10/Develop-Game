"""Checks of the save format (no engine):  python tests/test_save.py

- game/save/example_save.json passes game/schema/save.schema.json (when the jsonschema module is there)
- the checksum is the SHA-256 of the canonical JSON of the body (keys sorted, ',' and ':', UTF-8)
- header and body agree: chapter, active hero; the active hero is unlocked
- heroes unlock in their chapters (Bhanu 2, Vasanti 4, doc 03); each hero stands inside the region, the region is open,
  his home is one of his homes in game/ui/ui.json and open in this chapter
- mounts are kinds of game/items/mounts.json and their stables are places of regions.json
- inventory items are in game/items/items.json (when that catalogue exists)
- the fog bits have the right length for the map; passed missions exist in game/missions
- a save round-trips (write, gzip, read) without change and stays under the size target of ui.json"""
import json, os, sys, hashlib, base64, gzip, math
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

def canonical(obj):
    return json.dumps(obj, sort_keys=True, separators=(',', ':'), ensure_ascii=False).encode('utf-8')

S = load('game', 'schema', 'save.schema.json')
X = load('game', 'save', 'example_save.json')
U = load('game', 'ui', 'ui.json')
world = load('game', 'world', 'regions.json')
mounts = {k['id'] for k in load('game', 'items', 'mounts.json')['kinds']}
items_path = os.path.join(REPO, 'game', 'items', 'items.json')
items = {i['id'] for i in load('game', 'items', 'items.json')['items']} if os.path.exists(items_path) else None

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(X), key=lambda e: list(e.path))
    check(not errs, 'example_save.json passes save.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

B = X['body']; Hd = X['header']; Wd = B['world']
check(hashlib.sha256(canonical(B)).hexdigest() == X['checksum']['body_sha256'], 'checksum = SHA-256 of the canonical body')
check(Hd['chapter'] == Wd['chapter'], 'header chapter = world chapter')
check(Hd['kind'] == Hd['slot'].split('_')[0] or (Hd['kind'] in ('checkpoint', 'suspend') and Hd['slot'] == Hd['kind']), 'slot name matches the save kind')
check(B['heroes'][Hd['active_hero']]['unlocked'], 'the active hero is unlocked')

first = {h['id']: h['first_chapter'] for h in U['heroes']}
regions = {r['id']: r for r in world['regions']}
places = {}
for r in world['regions']:
    for s in r.get('settlements', []): places[s['id']] = r['id']
    for p in r.get('poi', []): places[p['id']] = r['id']
homes = {h['id']: h for h in U['homes']}
ch = Wd['chapter']
for hid, h in B['heroes'].items():
    check(h['unlocked'] == (ch >= first[hid]), '%s unlocked only from chapter %d' % (hid, first[hid]))
    if not h['unlocked']: continue
    p = h['position']; r = regions.get(p['region'])
    inside = r is not None and r['bbox_km'][0] <= p['x_km'] <= r['bbox_km'][2] and r['bbox_km'][1] <= p['y_km'] <= r['bbox_km'][3]
    check(inside, '%s stands inside the region %s' % (hid, p['region']))
    check(r is not None and r['unlock_chapter'] <= ch, '%s is in a region open by chapter %d' % (hid, ch))
    hm = homes.get(h['home'])
    check(hm is not None and hid in hm['heroes'] and hm['from_chapter'] <= ch <= hm['to_chapter'], '%s wakes at one of the homes, open now (%s)' % (hid, h['home']))
    bad = [m['kind'] for m in h['mounts'] if m['kind'] not in mounts] + [m['stable'] for m in h['mounts'] if m['stable'] not in places]
    check(not bad, '%s: mounts are known kinds with known stables' % hid + ('' if not bad else ': ' + ', '.join(bad)))
    if items is not None:
        bad = [i['item'] for i in h['inventory'] if i['item'] not in items]
        check(not bad, '%s: inventory items are in items.json' % hid + ('' if not bad else ': ' + ', '.join(bad)))
    check(('name' in h) == (hid == 'p_sainik'), '%s: only the Sainik carries a player-given name' % hid)
check(all(a in regions for a in Wd['areas_open']), 'every open area is a region id')
check(all(regions[a]['unlock_chapter'] <= ch for a in Wd['areas_open'] if a in regions), 'no area is open before its chapter')
check(Hd['region'] in regions and places.get(Hd['place']) == Hd['region'], 'header place is in the header region')

fog = Wd['fog']; sx, sy = world['map']['size_km']
check(fog['cols'] * fog['cell_m'] == sx * 1000 and fog['rows'] * fog['cell_m'] == sy * 1000, 'fog grid covers the %sx%s km world' % (sx, sy))
check(len(base64.b64decode(fog['bits_b64'])) == math.ceil(fog['cols'] * fog['rows'] / 8), 'fog bits have the right length')

mission_ids = {os.path.splitext(f)[0] for f in os.listdir(os.path.join(REPO, 'game', 'missions')) if f.endswith('.json')}
bad = [m['id'] for m in B['missions']['passed'] if m['id'] not in mission_ids]
check(not bad, 'every passed mission exists in game/missions' + ('' if not bad else ': ' + ', '.join(bad)))
check(all(m['from'].startswith('npc_') or m['from'].isalpha() for m in B['messages']), 'messages come from an npc_ id or an office')

raw = json.dumps(X, ensure_ascii=False).encode('utf-8'); gz = gzip.compress(raw)
back = json.loads(gzip.decompress(gz).decode('utf-8'))
check(back == X and hashlib.sha256(canonical(back['body'])).hexdigest() == X['checksum']['body_sha256'], 'save round-trips through gzip without change')
check(len(gz) <= U['save']['target_compressed_kb'] * 1024, 'compressed save %d bytes <= %d KB target' % (len(gz), U['save']['target_compressed_kb']))

print('\n%d failed' % len(fails) if fails else '\nall save checks passed')
sys.exit(1 if fails else 0)
