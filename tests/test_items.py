"""Checks of the items and shops file (no engine, no Blender):  python tests/test_items.py

- game/items/items.json is valid JSON and passes game/schema/items.schema.json (when the jsonschema module is there)
- at least 120 items; item, shop and service ids all different; every kind sits in a slot that fits it
- prices have at most 2 decimals (krishnala); sold items have a price; an item's kind is one its shops sell
- a shop that sells the item is open by the item's chapter; every shop has a settlement kind that is open by its chapter
- links: same_as, craft, requires, upgrade fits, hide animals, trade markets, shop keepers all point to things that exist
- reference numbers of doc 02 B8, doc 08 (weapons, arrows, armour, healing) and doc 09 (horse care) still hold
- every item_ id used by a mission file and by docs 08 and 10 exists; doc 10 names every shop and kind
- collectibles 60 / 40 / 30 (doc 02 B4.4); bags grow level by level; carrying trade goods from cheap to dear pays
- period rules: no coins, stirrups, saddles, temples, steel, paper or New World plants in item names"""
import glob, json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

D = load('game', 'items', 'items.json')
S = load('game', 'schema', 'items.schema.json')
roster = load('game', 'characters', 'roster.json')
world = load('game', 'world', 'regions.json')
items = D['items']; shops = D['shops']
by_id = {i['id']: i for i in items}; shop_by = {s['id']: s for s in shops}

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(D), key=lambda e: list(e.path))
    check(not errs, 'items.json passes items.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

# ---- ids and counts
ids = [i['id'] for i in items]
check(len(items) >= 120, '%d items (at least 120)' % len(items))
check(len(ids) == len(set(ids)), 'item ids all different')
check(all(re.match(r'^item_[a-z0-9_]{2,40}$', i) for i in ids), 'item ids start with item_')
sids = [s['id'] for s in shops]
check(len(sids) == len(set(sids)), '%d shops, ids all different' % len(sids))
svc = [v['id'] for s in shops for v in s['services']]
check(len(svc) == len(set(svc)), '%d services, ids all different' % len(svc))

# ---- kind -> allowed slots
SLOTS = {
    'bow': {'back'}, 'arrow': {'quiver'}, 'quiver': {'back', 'waist'}, 'melee': {'back', 'waist', 'hand'},
    'thrown': {'back'}, 'shield': {'shield_arm'}, 'armour': {'armour_body', 'armour_head'},
    'clothing': {'upper', 'lower', 'head_cover', 'waist', 'arms', 'feet'},
    'ornament': {'neck', 'ears', 'arms', 'waist', 'head_cover', 'feet'}, 'mark': {'marks'},
    'hairstyle': {'hair'}, 'beard': {'facial_hair'}, 'food': {'bag'}, 'drink': {'bag'}, 'medicine': {'bag'},
    'animal_care': {'horse'}, 'tool': {'bag', 'hand', 'waist', 'horse', 'cart'}, 'gift': {'bag', 'none'},
    'material': {'bag', 'horse'}, 'trade': {'bag', 'horse', 'cart'}, 'bag': {'bag'}, 'upgrade': {'none'},
    'collectible': {'none'}, 'reward': {'none'}, 'quest': {'hand'},
}
bad = [i['id'] for i in items if i['slot'] not in SLOTS.get(i['kind'], set())]
check(not bad, 'every item sits in a slot that fits its kind' + ('' if not bad else ': ' + ', '.join(bad)))
bad = [i['id'] for i in items if i['slot'] == 'bag' and i['kind'] != 'bag' and 'same_as' not in i and 'bag_group' not in i]
check(not bad, 'every item kept in the bag has a bag_group (its stack limit)' + ('' if not bad else ': ' + ', '.join(bad)))

# ---- places
animals = {a['id'] for a in roster['animals']}
keepers = {a['id'] for a in roster['ambient']} | {c['id'] for c in roster['characters']} | {'none'}
regions = {r['id']: r for r in world['regions']}
kind_open = {}
for r in world['regions']:
    for s in r.get('settlements', []):
        k = s['kind']; kind_open[k] = min(kind_open.get(k, 99), r.get('unlock_chapter', 1))

for s in shops:
    bad = []
    if s['keeper'] not in keepers: bad.append('keeper %r not in roster' % s['keeper'])
    for k in s['settlement_kinds']:
        if k not in kind_open: bad.append('settlement kind %r not in regions.json' % k)
    if min((kind_open.get(k, 99) for k in s['settlement_kinds']), default=99) > s['chapter']:
        bad.append('no settlement of its kinds is open by chapter %d' % s['chapter'])
    o, c = s['hours']
    if not (0 <= o < c <= 24): bad.append('hours %r' % s['hours'])
    if not s['sells_kinds'] and not s['services']: bad.append('sells nothing and has no service')
    check(not bad, '%-20s ch%-2d %s' % (s['id'], s['chapter'], '; '.join(bad) if bad else 'fine'))

# ---- each item
def cents(p): return abs(round(p * 100) - p * 100) < 1e-6
heroes = {'p_sainik', 'p_bhanu', 'p_vasanti'}
item_fails = []
for i in items:
    iid = i['id']; p = i['price_nishka']; bad = []
    if 'same_as' in i:
        t = by_id.get(i['same_as']['item'])
        if t is None: bad.append('same_as unknown %r' % i['same_as']['item'])
        elif 'same_as' in t: bad.append('same_as points to another alias')
        elif t['kind'] != i['kind']: bad.append('same_as kind %s != %s' % (t['kind'], i['kind']))
        if p is not None or i['shops']: bad.append('an alias has no price or shop of its own')
    if p is not None and not cents(p): bad.append('price %r has more than 2 decimals' % p)
    if i['shops'] and p is None: bad.append('sold in shops but no price')
    if p is not None and not i['shops'] and i['kind'] not in ('reward',): bad.append('has a price but no shop')
    for sh in i['shops']:
        if sh not in shop_by: bad.append('unknown shop %r' % sh)
        elif i['kind'] not in shop_by[sh]['sells_kinds']: bad.append('%s does not sell kind %s' % (sh, i['kind']))
    if i['shops'] and all(sh in shop_by for sh in i['shops']):
        if min(shop_by[sh]['chapter'] for sh in i['shops']) > i['chapter']:
            bad.append('no shop open by chapter %d' % i['chapter'])
    if not set(i['heroes']) <= heroes: bad.append('unknown hero')
    for need in (i.get('craft') or {}).get('needs', {}):
        if need not in by_id: bad.append('craft needs unknown %r' % need)
    for need in (i.get('requires') or {}).get('items', []):
        if need not in by_id: bad.append('requires unknown %r' % need)
    st = i['stats']
    for f in st.get('fits', []):
        if f not in by_id or 'same_as' in by_id[f]: bad.append('upgrade fits unknown %r' % f)
    if i['kind'] == 'upgrade' and not st.get('fits'): bad.append('upgrade without fits')
    if 'animal' in st and st['animal'] not in animals: bad.append('animal %r not in roster' % st['animal'])
    if i['kind'] == 'trade' and 'same_as' not in i:
        m = st.get('markets', {})
        for r in m.get('cheap', []) + m.get('dear', []):
            if r not in regions: bad.append('market %r not a region' % r)
        if set(m.get('cheap', [])) & set(m.get('dear', [])): bad.append('a region is both cheap and dear')
        if 'weight_kg' not in st: bad.append('trade good without weight_kg')
    if i['kind'] == 'arrow' and 'same_as' not in i and 'battle_ok' not in st: bad.append('arrow without battle_ok')
    if i['slot'] == 'horse' and i['kind'] in ('material', 'trade') and 'weight_kg' not in st: bad.append('horse load without weight_kg')
    words = i['name'].lower()
    for w in ('coin', 'stirrup', 'saddle', 'horseshoe', 'temple', 'idol', 'steel', 'paper', 'tobacco', 'chilli', 'chili',
              'potato', 'tomato', 'maize', 'coffee', ' tea', 'gunpowder', 'brick of gold'):
        if w in words: bad.append('period rule: %r in the name' % w.strip())
    if bad: item_fails.append('%s: %s' % (iid, '; '.join(bad)))
check(not item_fails, 'every item is consistent (%d checked)' % len(items) + ''.join('\n      ' + x for x in item_fails[:20]))

# ---- reference numbers
REF = {  # doc 02 B8 / doc 08 C3, C5, C13 / doc 09 C3 and C5
    'item_meal_odana': 0.05, 'item_sura': 0.03, 'item_arrow_reed': 0.20, 'item_arrow_iron': 2, 'item_bow_bamboo': 8,
    'item_sword_copper': 6, 'item_sword_iron': 15, 'item_spear': 15, 'item_armour_hide': 10,
    'item_bow_light': 6, 'item_bow_great': 25, 'item_arrow_blunt': 0.10, 'item_arrow_bone': 0.40, 'item_arrow_copper': 1,
    'item_arrow_bhalla': 3, 'item_arrow_kshurapra': 4, 'item_arrow_karnin': 3, 'item_arrow_fire': 2, 'item_arrow_poison': 3,
    'item_dagger': 2, 'item_staff': 0.10, 'item_javelin': 3, 'item_mace': 12, 'item_axe': 5, 'item_goad': 1,
    'item_shield_hide': 3, 'item_shield_studded': 12, 'item_armour_quilt': 4, 'item_armour_plated': 45, 'item_helmet': 6,
    'item_bandage': 0.02, 'item_herb_paste': 0.10, 'item_ghee_honey': 0.20, 'item_antidote': 0.30,
    'item_fodder_green': 0.03, 'item_barley_measure': 0.05, 'item_barley_ball': 0.20, 'item_horse_salve': 1,
    'item_horse_brush': 0.20, 'item_linchpin_kit': 1, 'item_gift_cow': 4,
}
off = ['%s %r != %r' % (k, (by_id.get(k) or {}).get('price_nishka'), v) for k, v in REF.items()
       if k not in by_id or abs((by_id[k]['price_nishka'] or -1) - v) > 1e-9]
check(not off, 'prices match docs 02, 08 and 09 (%d reference prices)' % len(REF) + ('' if not off else ': ' + '; '.join(off)))
def stat(i, k): return (by_id.get(i) or {}).get('stats', {}).get(k)
check(stat('item_arrow_iron', 'damage') == 38 and stat('item_arrow_iron', 'armour_ignore_pct') == 30, 'iron arrow 38 damage, ignores 30% armour (doc 08 C3.3)')
check(all(stat(a, 'battle_ok') is False for a in ('item_arrow_karnin', 'item_arrow_fire', 'item_arrow_poison')), 'barbed, fire and poison arrows are not allowed on battle days (doc 08)')
check(stat('item_sword_iron', 'damage_light') == 28 and stat('item_sword_iron', 'damage_heavy') == 44, 'iron sword 28 / 44 (doc 08 C5.2)')
check(stat('item_armour_plated', 'cut_pct') == 45 and stat('item_armour_hide', 'pierce_pct') == 25, 'armour values of doc 08 C13.4')
check(stat('item_quiver', 'holds') == 24 and stat('item_quiver_hip', 'holds') == 8, 'quivers hold 24 and 8 (doc 08 C3.4)')
check(by_id.get('item_arrow_reed', {}).get('unit') == 20 and by_id.get('item_javelin', {}).get('unit') == 3, 'arrows are sold in 20s, javelins in 3s')
check(D['price_rules']['cow_nishka'] == 4 and D['price_rules']['krishnala_per_nishka'] == 100, 'a cow is 4 nishka, a nishka is 100 krishnala (doc 02 B8)')

# ---- ids used elsewhere
used = {}
for path in glob.glob(os.path.join(REPO, 'game', 'missions', '*.json')):
    for m in re.findall(r'"(item_[a-z0-9_]+)"', open(path, encoding='utf-8').read()):
        used.setdefault(m, os.path.basename(path))
miss = sorted('%s (%s)' % (k, v) for k, v in used.items() if k not in by_id)
check(not miss, 'every item_ id of the %d mission files exists (%d ids)' % (len(glob.glob(os.path.join(REPO, 'game', 'missions', '*.json'))), len(used)) + ('' if not miss else ': ' + ', '.join(miss)))
for doc in ('08-combat.md', '10-items-and-shops.md'):
    p = os.path.join(REPO, 'docs', 'design', doc)
    if not os.path.exists(p):
        check(False, 'docs/design/%s exists' % doc); continue
    text = open(p, encoding='utf-8').read()
    named = set(re.findall(r'\bitem_[a-z0-9_]{2,}', text))
    miss = sorted(n for n in named if n not in by_id)
    check(not miss, 'every item_ id named in doc %s exists (%d ids)' % (doc[:2], len(named)) + ('' if not miss else ': ' + ', '.join(miss)))
doc10 = os.path.join(REPO, 'docs', 'design', '10-items-and-shops.md')
if os.path.exists(doc10):
    text = open(doc10, encoding='utf-8').read()
    miss = [s for s in sids if s not in text]
    check(not miss, 'doc 10 names every shop' + ('' if not miss else ': ' + ', '.join(miss)))
    kinds = sorted({i['kind'] for i in items})
    miss = [k for k in kinds if '`%s`' % k not in text]
    check(not miss, 'doc 10 names every kind' + ('' if not miss else ': ' + ', '.join(miss)))
    check('## Sources' in text, 'doc 10 ends with a Sources section')

# ---- collectibles, bags, economy
check(stat('item_col_old_arrowhead', 'total') == 60 and stat('item_col_peacock_feather', 'total') == 40 and stat('item_col_grey_bowl', 'total') == 30,
      'collectibles 60 arrowheads, 40 feathers, 30 bowls (doc 02 B4.4)')
lv = D['bag_levels']
ok = all(by_id.get(b['item'], {}).get('kind') == 'bag' and by_id[b['item']]['stats'].get('level') == b['level'] for b in lv)
ok = ok and all(lv[n]['level'] == n + 1 for n in range(len(lv)))
ok = ok and all(all(lv[n + 1]['stacks'][k] > lv[n]['stacks'][k] for k in lv[n]['stacks']) for n in range(len(lv) - 1))
check(ok, '%d bag levels: each a bag item, every stack grows level by level (RDR2 satchels)' % len(lv))
pr = D['price_rules']
check(pr['sell_ratio'] * pr['market_factor']['dear'] > pr['market_factor']['cheap'] * 1.2,
      'carrying goods from a cheap to a dear market pays more than 20%% (%.2f -> %.2f)' % (pr['market_factor']['cheap'], pr['sell_ratio'] * pr['market_factor']['dear']))
check(pr['sell_ratio'] < 1 and pr['fence_ratio'] < pr['sell_ratio_used'] <= pr['sell_ratio'], 'selling pays less than buying; the fence pays least')
f = pr['dharma_factor']
check((f['cruel'], f['crooked'], f['ordinary'], f['upright'], f['righteous']) == (1.5, 1.2, 1.0, 0.9, 0.75), 'Dharma price bands of doc 02 B7 (+50, +20, 0, -10, -25%)')
first = sum(by_id[i]['price_nishka'] for i in ('item_bow_bamboo', 'item_arrow_iron', 'item_armour_hide', 'item_sword_iron', 'item_cl_belt_leather'))
check(first < 60, 'a first full kit (bamboo bow, iron arrows, hide armour, iron sword, belt) costs less than a chariot body: %.2f nishka' % first)

print('\n' + ('all checks passed' if not fails else '%d checks FAILED' % len(fails)))
sys.exit(1 if fails else 0)
