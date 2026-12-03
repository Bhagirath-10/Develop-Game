"""Checks of the game data (no Blender): every mission validates against game/schema/mission.schema.json, its stage graph
is whole (start stage exists, every "next"/"on_fail" stage exists, every stage can be reached), every conversation it
plays exists, ids match file names and are unique, chapters are 1..18; when the roster and the regions exist, the
characters and places named by missions are checked against them: npc_<roster id> or npc_x_<extra>, and every loc_ id
in game/world/locations.json when that file exists."""
import json, os, re, sys
from jsonschema import Draft202012Validator
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); G = os.path.join(REPO, 'game')
fails = []; warns = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok: fails.append(msg)
def warn(msg): print('note  ' + msg); warns.append(msg)
def walk(x, key=None):
    """Every (key, value) pair in a JSON tree."""
    if isinstance(x, dict):
        for k, v in x.items(): yield k, v; yield from walk(v, k)
    elif isinstance(x, list):
        for v in x: yield from walk(v, key)

schema = json.load(open(os.path.join(G, 'schema', 'mission.schema.json'), encoding='utf-8'))
Draft202012Validator.check_schema(schema); V = Draft202012Validator(schema); check(True, 'mission schema is a valid JSON Schema (2020-12)')
KEYWORDS = set(re.findall(r'"(npc_[a-z0-9_]+)"', json.dumps(schema)))    # words of the format itself (npc_dead, ...)
roster_p = os.path.join(G, 'characters', 'roster.json'); regions_p = os.path.join(G, 'world', 'regions.json')
roster = json.load(open(roster_p, encoding='utf-8')) if os.path.exists(roster_p) else None
regions = json.load(open(regions_p, encoding='utf-8')) if os.path.exists(regions_p) else None
char_ids = {c['id'] for c in roster['characters']} | {a.get('id') for a in roster.get('ambient', []) + roster.get('animals', []) if isinstance(a, dict)} if roster else set()
locations_p = os.path.join(G, 'world', 'locations.json')
locations = {l['id'] for l in json.load(open(locations_p, encoding='utf-8'))['locations']} if os.path.exists(locations_p) else None
seen = {}
mdir = os.path.join(G, 'missions')
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception as e: check(False, '%s: not valid JSON: %s' % (f, e)); continue
    errs = sorted(V.iter_errors(m), key=lambda e: list(e.path))
    check(not errs, '%s: matches the schema' % f + ('' if not errs else ' -- ' + '; '.join('%s: %s' % ('/'.join(map(str, e.path)), e.message[:120]) for e in errs[:5])))
    if errs: continue
    check(m['id'] == f[:-5], '%s: id %r is the file name' % (f, m['id']))
    check(m['id'] not in seen, '%s: id is unique' % f); seen[m['id']] = f
    stages = {s['id']: s for s in m['stages']}
    check(len(stages) == len(m['stages']), '%s: stage ids unique' % f)
    check(m['start_stage'] in stages, '%s: start stage %r exists' % (f, m['start_stage']))
    refs = set(); bad = []
    for s in m['stages']:
        for k, v in walk(s):
            if k in ('next', 'stage', 'goto', 'on_fail_stage', 'to_stage') and isinstance(v, str):
                refs.add(v)
                if v not in stages and v not in ('end', 'pass', 'fail', 'complete', 'mission_pass', 'mission_fail'): bad.append(v)
    check(not bad, '%s: every next stage exists' % f + ('' if not bad else ' (missing: %s)' % ', '.join(sorted(set(bad)))))
    reach = {m['start_stage']}; todo = [m['start_stage']]
    while todo:
        s = stages.get(todo.pop())
        if not s: continue
        for k, v in walk(s):
            if k in ('next', 'stage', 'goto', 'on_fail_stage', 'to_stage') and isinstance(v, str) and v in stages and v not in reach: reach.add(v); todo.append(v)
    lost = sorted(set(stages) - reach)
    check(not lost, '%s: every stage can be reached from the start' % f + ('' if not lost else ' (not reached: %s)' % ', '.join(lost)))
    convs = {c['id'] for c in m.get('dialogue', [])}
    played = {v for k, v in walk(m) if k == 'conversation' and isinstance(v, str)}
    check(played <= convs, '%s: every conversation played is written' % f + ('' if played <= convs else ' (missing: %s)' % ', '.join(sorted(played - convs))))
    if roster:
        named = {v for k, v in walk(m) if k in ('npc', 'speaker', 'character', 'target') and isinstance(v, str) and not v.startswith(('loc_', 'obj_', 'item_', 'player'))}
        unknown = sorted(n for n in named if n not in char_ids and not n.startswith('npc_'))
        if unknown: warn('%s: names not in the roster: %s' % (f, ', '.join(unknown)))
        # decision 5 (docs/design/07-decisions.md): npc_<roster id>, or npc_x_<name> for a one-mission extra
        npcs = {v for k, v in walk(m) if isinstance(v, str) and re.fullmatch(r'npc_[a-z0-9_]+', v) and v not in KEYWORDS}
        bad_npc = sorted(n for n in npcs if not n.startswith('npc_x_') and n[4:] not in char_ids)
        check(not bad_npc, '%s: every npc_ id is a roster id or an npc_x_ extra' % f + ('' if not bad_npc else ' (unknown: %s)' % ', '.join(bad_npc)))
    if locations is not None:
        locs = {v for k, v in walk(m) if isinstance(v, str) and re.fullmatch(r'loc_[a-z0-9_]+', v)}
        missing = sorted(locs - locations)
        check(not missing, '%s: every loc_ id is in game/world/locations.json' % f + ('' if not missing else ' (missing: %s)' % ', '.join(missing)))
print('\n%d checks failed, %d notes' % (len(fails), len(warns)) if fails else '\nall checks passed (%d notes)' % len(warns))
sys.exit(1 if fails else 0)
