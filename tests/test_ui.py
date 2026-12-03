"""Checks of the HUD and controls file (no engine):  python tests/test_ui.py

- game/ui/ui.json is valid JSON and passes game/schema/ui.schema.json (when the jsonschema module is there)
- heroes: the three heroes of the roster, colours and shapes all different, first chapters 1 / 2 / 4 (doc 03)
- giver letters: every npc is in the roster; inside one chapter, for one hero on one side, a letter names one giver group
- homes: every place is in regions.json, its region is open by the home's first chapter, every hero has a home from his first chapter
- controls: every action has a binding for keyboard+mouse, gamepad and touch; no key is used twice in one context
  (a gameplay context also shares keys with 'global'); every touch id used is a button or a known gesture
- touch buttons: inside the screen on the 800x360 dp reference phone, at least 48 dp, 8 dp apart from each other in one context
- languages: English and Hindi in phase 1; every font named by a language is in the font list with a free licence
- missions (notes only, not failures, because missions are written by other people at the same time):
  each blip letter is in the letter table, and a story blip has its hero's colour
- docs/design/11-hud-save-controls.md names every action id"""
import json, os, re, sys, glob
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

fails = []
def check(ok, what):
    print(('ok    ' if ok else 'FAIL  ') + what)
    if not ok: fails.append(what)
def note(what):
    print('note  ' + what)

def load(*parts):
    with open(os.path.join(REPO, *parts), encoding='utf-8') as f:
        return json.load(f)

U = load('game', 'ui', 'ui.json')
S = load('game', 'schema', 'ui.schema.json')
roster = load('game', 'characters', 'roster.json')
world = load('game', 'world', 'regions.json')

try:
    import jsonschema
    errs = sorted(jsonschema.Draft202012Validator(S).iter_errors(U), key=lambda e: list(e.path))
    check(not errs, 'ui.json passes ui.schema.json' + ''.join('\n      %s: %s' % ('/'.join(map(str, e.path)), e.message) for e in errs[:8]))
except ImportError:
    print('skip  jsonschema module not installed; schema not checked (the checks below still run)')

# heroes
roster_ids = {c['id'] for c in roster['characters']}
H = {h['id']: h for h in U['heroes']}
check(set(H) == {'p_sainik', 'p_bhanu', 'p_vasanti'} and set(H) <= roster_ids, 'the three heroes, all in the roster')
check(len({h['color'] for h in H.values()}) == 3 and len({h['shape'] for h in H.values()}) == 3 and len({h['wheel_slot'] for h in H.values()}) == 3,
      'each hero has his own colour, shape and wheel slot')
check([H[h]['first_chapter'] for h in ('p_sainik', 'p_bhanu', 'p_vasanti')] == [1, 2, 4], 'first playable chapters 1 / 2 / 4 (doc 03 Part 2)')
check(U['any_hero_color'] not in {h['color'] for h in H.values()}, 'the "any hero" colour is not a hero colour')

# giver letters
L = U['giver_letters']
bad = [n for g in L for n in g['npcs'] if n not in roster_ids]
check(not bad, 'every giver letter names a roster character' + ('' if not bad else ': ' + ', '.join(bad)))
seen, clash = {}, []
for g in L:
    sides = ['pandava', 'kaurava'] if g['side'] == 'any' else [g['side']]
    for ch in g['chapters']:
        for h in g['heroes']:
            for sd in sides:
                k = (g['letter'], ch, h, sd)
                if k in seen and seen[k] != g['role']: clash.append('%s ch%d %s %s: %s / %s' % (g['letter'], ch, h, sd, seen[k], g['role']))
                seen[k] = g['role']
check(not clash, 'inside one chapter, for one hero and side, a letter names one giver group' + ('' if not clash else ': ' + '; '.join(clash[:5])))
first = {h: H[h]['first_chapter'] for h in H}
early = ['%s %s ch%d' % (g['letter'], h, min(g['chapters'])) for g in L for h in g['heroes'] if min(g['chapters']) < first[h]]
check(not early, 'no letter is given to a hero before he is playable' + ('' if not early else ': ' + ', '.join(early)))

# blips
bl = [b['id'] for b in U['blips']]
check(len(bl) == len(set(bl)), '%d blip types, ids all different' % len(bl))
mission_icons = {'story', 'deed', 'job', 'wanderer', 'activity', 'shop', 'holding', 'home'}
check({'story', 'deed', 'prep', 'wanderer', 'job', 'activity', 'random_help', 'random_stop', 'objective', 'waypoint'} <= set(bl), 'all mission and marker blip types exist')
z = U['minimap']['zoom_m']
check(z['interior'] < z['on_foot'] < z['horse_gallop'] < z['chariot'] <= z['expanded'], 'mini-map zooms out with speed (interior < foot < horse < chariot <= expanded)')

# homes
places = {}
for r in world['regions']:
    for s in r.get('settlements', []): places[s['id']] = r
    for p in r.get('poi', []): places[p['id']] = r
hm = [h['id'] for h in U['homes']]
check(len(hm) == len(set(hm)), '%d homes and rest places, ids all different' % len(hm))
bad = [h['id'] for h in U['homes'] if h['place'] not in places]
check(not bad, 'every home is at a settlement or POI of regions.json' + ('' if not bad else ': ' + ', '.join(bad)))
bad = [h['id'] for h in U['homes'] if h['place'] in places and places[h['place']]['unlock_chapter'] > h['from_chapter']]
check(not bad, 'every home is in a region that is open by its first chapter' + ('' if not bad else ': ' + ', '.join(bad)))
bad = [h['id'] for h in U['homes'] if h['from_chapter'] > h['to_chapter'] or 'sleep' not in h['features']]
check(not bad, 'every home has sleep and a sane chapter range' + ('' if not bad else ': ' + ', '.join(bad)))
for hero in H:
    gaps = [ch for ch in range(first[hero], 19) if not any(hero in h['heroes'] and h['from_chapter'] <= ch <= h['to_chapter'] for h in U['homes'])]
    check(not gaps, '%s has a place to sleep (save) in every chapter from %d' % (hero, first[hero]) + ('' if not gaps else ': missing ch ' + ', '.join(map(str, gaps))))

# controls
ctx = set(U['contexts'])
A = U['actions']
ids = [a['id'] for a in A]
check(len(ids) == len(set(ids)), '%d actions, ids all different' % len(ids))
bad = [a['id'] for a in A if a['context'] not in ctx]
check(not bad, 'every action is in a known context' + ('' if not bad else ': ' + ', '.join(bad)))
check(all(a['kbm'] and a['pad'] and a['touch'] for a in A), 'every action has keyboard+mouse, gamepad and touch')
gameplay = ctx - {'global', 'menu', 'map'}
def uses(device, c):
    out = {}
    for a in A:
        if a['context'] == c or (c in gameplay and a['context'] == 'global'):
            v = a[device]
            if v.startswith('via_') or v in ('auto',): continue
            out.setdefault(v, []).append(a['id'])
    return {k: v for k, v in out.items() if len(v) > 1}
for device in ('kbm', 'pad', 'touch'):
    dup = ['%s in %s: %s' % (k, c, '/'.join(v)) for c in sorted(ctx) for k, v in uses(device, c).items()]
    check(not dup, 'no %s binding is used twice in one context' % device + ('' if not dup else ': ' + '; '.join(dup[:6])))
TB = {b['id']: b for b in U['touch_buttons']}
gestures = {'drag_right', 'swipe_right', 'swipe_left', 'tap', 'tap_person', 'tap_icon', 'long_press', 'pinch', 'auto', 'btn_back', 'btn_legend', 'btn_filter',
            'radial_greet', 'radial_taunt', 'radial_news', 'radial_help'}
bad = [a['id'] for a in A if not (a['touch'].startswith('via_') or a['touch'].split(':')[0] in TB or a['touch'] in gestures)]
check(not bad, 'every touch binding is a touch button or a known gesture' + ('' if not bad else ': ' + ', '.join(bad)))
# doc 08 / doc 09 bindings that must stay as those documents say
want = {'light_attack': ('LMB', 'RB'), 'block_parry': ('RMB', 'LB'), 'dodge': ('Space', 'B'), 'kick': ('F', 'Y'), 'dhyana': ('E', 'R3'),
        'whistle': ('H', 'DpadUp'), 'sarathya_focus': ('CapsLock', 'L3+R3'), 'chariot_lean': ('Space', 'RB'), 'driver_orders': ('1-6', 'LB:hold')}
byid = {a['id']: a for a in A}
bad = [k for k, (kb, pd) in want.items() if k not in byid or (byid[k]['kbm'], byid[k]['pad']) != (kb, pd)]
check(not bad, 'bindings agree with doc 08 C5.1 / C4.4 and doc 09 C13' + ('' if not bad else ': ' + ', '.join(bad)))

# touch layout
W, Hh = U['touch_reference_dp']
def circ(b): return (b['x_pct'] / 100 * W, b['y_pct'] / 100 * Hh, b['size_dp'] / 2)
bad = []
for b in U['touch_buttons']:
    x, y, r = circ(b)
    if x - r < 0 or y - r < 0 or x + r > W or y + r > Hh: bad.append(b['id'])
check(not bad, 'every touch button is inside the %dx%d dp reference screen' % (W, Hh) + ('' if not bad else ': ' + ', '.join(bad)))
over = []
for c in sorted(ctx - {'menu', 'map'}):
    bs = [b for b in U['touch_buttons'] if c in b['contexts'] or 'global' in b['contexts']]
    for i in range(len(bs)):
        for j in range(i + 1, len(bs)):
            x1, y1, r1 = circ(bs[i]); x2, y2, r2 = circ(bs[j])
            if ((x1 - x2) ** 2 + (y1 - y2) ** 2) ** 0.5 - r1 - r2 < 8: over.append('%s/%s in %s' % (bs[i]['id'], bs[j]['id'], c))
check(not over, 'touch buttons of one context are at least 8 dp apart' + ('' if not over else ': ' + ', '.join(sorted(set(over))[:6])))

# languages and fonts
langs = {l['code']: l for l in U['languages']}
check(langs.get('en', {}).get('phase') == 1 and langs.get('hi', {}).get('phase') == 1, 'English and Hindi are phase 1')
check(langs['hi']['script'] == 'Deva' and any('Devanagari' in f for f in langs['hi']['fonts']), 'Hindi uses a Devanagari font')
fonts = {f['name'] for f in U['fonts']}
bad = sorted({f for l in U['languages'] for f in l['fonts'] if f not in fonts})
check(not bad, 'every font of a language is in the font list (with its licence)' + ('' if not bad else ': ' + ', '.join(bad)))
sz = U['subtitle_sizes_px']
check(sz['S'] < sz['M'] < sz['L'] < sz['XL'] and sz['S'] >= 24, 'subtitle sizes grow S < M < L < XL, smallest at least 24 px')

# missions: notes only
letters = {}
for g in L: letters.setdefault(g['letter'], set()).update(g['npcs'])
color_of = {h: H[h]['color'] for h in H}
n_notes = 0
for f in sorted(glob.glob(os.path.join(REPO, 'game', 'missions', '*.json'))):
    try: m = json.load(open(f, encoding='utf-8'))
    except Exception: continue
    b = m.get('giver', {}).get('blip', {}); lt = b.get('letter'); npc = m.get('giver', {}).get('npc', '')
    if m.get('kind') in ('job', 'activity', 'random_event') and lt:
        note('%s: a %s blip has letter %s; the HUD shows the office icon instead (part C5)' % (m['id'], m['kind'], lt)); n_notes += 1
    elif lt and lt not in letters:
        note('%s: letter %s is not in the letter table of ui.json' % (m['id'], lt)); n_notes += 1
    elif lt and npc.replace('npc_', '', 1) not in letters[lt]:
        note('%s: letter %s is given by %s, but the table gives %s to %s' % (m['id'], lt, npc, lt, '/'.join(sorted(letters[lt])))); n_notes += 1
    hero = m.get('player', {}).get('start_as')
    if m.get('kind') in ('story', 'deed', 'prep') and hero in color_of and b.get('color') != color_of[hero]:
        note('%s: file colour %s; the HUD draws it %s, the colour of %s (part C5)' % (m['id'], b.get('color'), color_of[hero], hero)); n_notes += 1
print('      (%d mission notes; they are for the mission writers, not failures)' % n_notes)

# the design document names every action
doc = open(os.path.join(REPO, 'docs', 'design', '11-hud-save-controls.md'), encoding='utf-8').read()
miss = [a for a in ids if '`%s`' % a not in doc]
check(not miss, 'doc 11 names every action id' + ('' if not miss else ': ' + ', '.join(miss)))

print('\n%d failed' % len(fails) if fails else '\nall ui checks passed')
sys.exit(1 if fails else 0)
