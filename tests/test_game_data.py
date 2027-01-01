"""Checks of the game data (no Blender): every mission validates against game/schema/mission.schema.json, its stage graph
is whole (start stage exists, every "next"/"on_fail" stage exists, every stage can be reached), every conversation it
plays exists, ids match file names and are unique, chapters are 1..18; when the roster and the regions exist, the
characters and places named by missions are checked against them: npc_<roster id> or npc_x_<extra>, and every loc_ id
in game/world/locations.json when that file exists; the replay field follows doc 02 B11 (one-time choices are
never replayable); story missions by hero stay within 3 points of 40 / 30 / 30 (doc 16 MC4); a story mission's
length is at most 12 minutes with at most about 3 minutes between retry points (doc 18 MS4), a file of a big mission act by act
and the whole of it 14 to 26 minutes (doc 26 N1); fail_tips name the mission's own fails (MS3);
a remembered choice names payoffs that a later mission defines at one of its stages, and every payoff is named (CE2);
an army block (wave 8) names only stages of its mission; every flag and counter a medal or an outcome tests is set by
something the running game does (test_medals_true.py)."""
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
    # a goal that is done stays done for the whole mission: a second one of the same id was done in its first second (the
    # grandsire's last day, 150 s long, was over at once because "hold" had been done the day before)
    ids = [o['id'] for x in m['stages'] for o in x.get('objectives', [])]; twice = sorted({i for i in ids if ids.count(i) > 1})
    check(not twice, '%s: objective ids unique in the mission' % f + ('' if not twice else ' (twice: %s)' % ', '.join(twice)))
    folk = {a.get(k) for x in m['stages'] for a in (x.get('on_enter') or []) + (x.get('on_exit') or []) if a.get('do') == 'spawn_npc' for k in ('id', 'npc')}
    who = [w for x in m['stages'] for o in x.get('objectives', []) for p in [(o.get('params') or {}).get('passenger')] if p for w in (p if isinstance(p, list) else [p])]          # on the player's chariot (preview/src/game/aboard.js)
    if who: check(all(w in folk for w in who), '%s: every passenger is a person of the mission' % f)
    # a scene does not begin before its people are put down: "play" stood above "spawn" in one list, and the king's counsel
    # was held by nobody, on an empty river bank (chapter 15; six lists in five missions)
    talk = {c['id']: {l.get('speaker') for l in c.get('lines', [])} for c in m.get('dialogue', [])}; early = []
    for x in m['stages']:
        for when in ('on_enter', 'on_exit'):
            L = x.get(when) or []
            for i, a in enumerate(L):
                if a.get('do') in ('play_cutscene', 'play_dialogue'): early += ['%s %s before %s' % (x['id'], a.get('conversation'), b['id']) for b in L[i + 1:] if b.get('do') == 'spawn_npc' and {b.get('npc'), b.get('id')} & talk.get(a.get('conversation'), set())]
    check(not early, '%s: nobody speaks before he is put down' % f + ('' if not early else ' (%s)' % ', '.join(early)))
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
    # replay (doc 02 B11, doc 16 M4): a one-time choice (a choose objective marked cannot_skip or great_choice, or the
    # chapter's Dharma choice, tag dharma_choice) is never replayable and says why; every story mission says whether it is
    rp = m.get('replay')
    one_time = 'dharma_choice' in m.get('tags', []) or any(o.get('type') == 'choose' and ((o.get('params') or {}).get('cannot_skip') or (o.get('params') or {}).get('great_choice'))
                                                          for s in m['stages'] for o in s.get('objectives', []))
    if m.get('kind') == 'story': check(rp is not None, '%s: a story mission says whether it can be replayed' % f)
    if one_time: check(rp is not None and not rp['allowed'] and bool(rp.get('reason')), '%s: a one-time choice is not replayable and gives a reason' % f)
    elif m.get('kind') == 'story' and rp is not None: check(rp['allowed'], '%s: a story mission without a one-time choice can be replayed' % f)
    # objective rules (doc 02 B14): a follow ends somewhere (MissionDb's load check), an archery round has the arrows for its count
    acts = [a for s in m['stages'] for a in (s.get('on_enter') or []) + (s.get('on_exit') or []) if isinstance(a, dict)]
    def walks_to(t):
        ids = {t, t[4:] if t.startswith('obj_') else t} | {a.get('id') for a in acts if a.get('do') == 'spawn_npc' and a.get('npc') == t}
        return any(a.get('do') == 'set_npc_task' and a.get('task') == 'walk_to' and a.get('location') and a.get('id') in ids for a in acts)
    for s in m['stages']:
        for o in s.get('objectives', []):
            p = o.get('params') or {}
            if o['type'] == 'follow':
                chase = (isinstance(p.get('catch_m'), (int, float)) and p['catch_m'] > 0) or p.get('chase') is True or p.get('catch') is True
                check(bool(o.get('location')) or chase or walks_to(o.get('target') or ''), '%s: follow %s has an end (a location, a walk_to task for its target, or a chase)' % (f, o['id']))
            arrows = p.get('arrows', p.get('max_shots'))
            if o['type'] == 'hit_targets' and isinstance(arrows, (int, float)):
                check(arrows >= o.get('count', 1), '%s: hit_targets %s has at least count (%d) arrows' % (f, o['id'], o.get('count', 1)))
    # armies on the field (wave 8, preview/src/game/army.js): the stages an army block names are stages of the mission
    if m.get('army'):
        bad_st = sorted(set(m['army'].get('stages', {})) - set(stages))
        check(not bad_st, '%s: the army block names only stages of the mission' % f + ('' if not bad_st else ' (unknown: %s)' % ', '.join(bad_st)))
    if locations is not None:
        locs = {v for k, v in walk(m) if isinstance(v, str) and re.fullmatch(r'loc_[a-z0-9_]+', v)}
        missing = sorted(locs - locations)
        check(not missing, '%s: every loc_ id is in game/world/locations.json' % f + ('' if not missing else ' (missing: %s)' % ', '.join(missing)))
# mission length (doc 18 MS4): the start card's "About N min" is `est_minutes` or this estimate from the objectives
# (the same rules are in preview/src/game/mission_card.js estMinutes: change both).  The estimate follows the stage graph
# the way a player plays it: one branch of every fork (the longest), only the objectives that must be done (not the
# optional ones; the shortest of an "any" stage), and a defend / survive beside other objectives runs alongside them
# (its own seconds when it has them).  A story mission is at most 12 minutes, and no stretch between two retry points
# (the start and every checkpoint stage) is longer than about 3 minutes (rounded, as the card rounds).
# the people over whose heads a name shows (doc 20 #13, wave 8 review): a spawned person whose id reads as an activity
# ("Horse riding") has a plain name in the page (names_plain.js, side_names.js, text.js); a child by his id ("lost boy")
# is spawned with a child's model (else a grown body stands for him).  Checks for the side work, notes for the rest.
_names_src = ''.join(open(os.path.join(REPO, 'preview', 'src', 'game', n), encoding='utf-8').read() for n in ('names_plain.js', 'side_names.js', 'text.js') if os.path.exists(os.path.join(REPO, 'preview', 'src', 'game', n)))
_named = set(re.findall(r'\b(npc_[a-z0-9_]+)\s*:', _names_src))
_ACT = re.compile(r'_(riding|hunting|walking|working|sleeping|bathing|running|fighting|drinking)(_|$)')
_KID_ID = re.compile(r'_(boy|girl|child|infant)$'); _KID_MODEL = re.compile(r'(^|_)(boy|girl|child|children|infant)(_|$)')
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    side = f.startswith('side_')
    for s in m.get('stages', []):
        for a in s.get('on_enter') or []:
            if not isinstance(a, dict) or a.get('do') != 'spawn_npc': continue
            n, mod = a.get('npc') or '', a.get('model') or ''
            if _ACT.search(n) and n not in _named:
                (check(False, '%s: %s reads as an activity over his head: give it a plain name' % (f, n)) if side else warn('%s: %s reads as an activity (no plain name)' % (f, n)))
            if _KID_ID.search(n) and not _KID_MODEL.search(mod) and not n.startswith('npc_o_'):
                (check(False, '%s: %s is a child: spawn him with a child model, not %r' % (f, n, mod)) if side else warn('%s: child %s spawned with the grown model %r' % (f, n, mod)))
OBJ_MIN = {'watch_cutscene': 0.6, 'talk_to': 0.4, 'choose': 0.3, 'wait': 0.5, 'recite': 0.8, 'go_to': 1.0, 'deliver': 1.2, 'collect': 1.0,
           'escort': 1.5, 'follow': 1.5, 'defeat': 1.5, 'defend': 2.0, 'survive': 2.0, 'race': 2.0, 'drive_chariot': 1.5, 'minigame': 1.5,
           'hit_targets': 1.5, 'reach_unseen': 1.5}
ALONG = ('defend', 'survive')
# The road to an objective's place counts as it is run: metres / speed and a little for the deed itself (ROAD_BASE), when
# both places are known (game/world); a road with params.cut_to_m is cut (preview/src/game/systems.js planCut).
RUN_MPS = 3.6; DRIVE_MPS = 7.0; RACE_MPS = 9.5; OX_MPS = 2.8     # the jog, a chariot at a trot, one that is raced or hunted, a bullock cart
TALK_M, QUIET_M = 120, 15                                   # gone before the cut: while the stage's talk plays, without one
ROAD_BASE = {'go_to': 0.1, 'deliver': 0.2, 'escort': 0.3, 'follow': 0.3, 'talk_to': 0.4, 'reach_unseen': 0.8, 'drive_chariot': 0.3, 'race': 0.3, 'collect': 0.7}
loc_p = os.path.join(G, 'world', 'locations.json')
loc_by_id = {l['id']: l for l in json.load(open(loc_p, encoding='utf-8'))['locations']} if os.path.exists(loc_p) else {}
poi_km = {p['id']: p['pos_km'] for r in (regions or {}).get('regions', []) for p in r.get('poi', []) if p.get('pos_km')}
town_km = {t['id']: t['pos_km'] for r in (regions or {}).get('regions', []) for t in r.get('settlements', []) if t.get('pos_km')}
def place_km(i, depth=0):
    """The designed spot of a place (systems.js rawPlace), or None."""
    l = loc_by_id.get(i)
    if not l or depth > 6: return None
    at = {'poi': l['at']} if isinstance(l.get('at'), str) else l.get('at') or {}
    b = poi_km.get(at.get('poi')) or town_km.get(at.get('settlement')) or (place_km(at['location'], depth + 1) if at.get('location') else None)
    if not b: return None
    o = l.get('offset_m') or [0, 0]
    if isinstance(o, dict): o = [o.get('east', o.get('x', 0)), o.get('north', o.get('y', 0))]
    return (b[0] + o[0] / 1000.0, b[1] + o[1] / 1000.0)
def metres(a, b): return ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5 * 1000 if a and b else None
def num(v): return v if isinstance(v, (int, float)) and not isinstance(v, bool) else 0
def is_chase(o): p = o.get('params') or {}; return num(p.get('catch_m')) > 0 or p.get('chase') is True or p.get('catch') is True
def by_wheel(o): p = o.get('params') or {}; return o['type'] in ('drive_chariot', 'race') or any(p.get(k) for k in ('vehicle', 'by_chariot', 'on_horse', 'mount', 'drive'))
def talks(s): return any(a.get('do') == 'play_dialogue' for a in s.get('on_enter') or [])
def road_m(o, a, b, talk=True):
    """Metres of the road from a to b that are really gone: a long one with cut_to_m is cut."""
    d = metres(a, b); cut = num((o.get('params') or {}).get('cut_to_m'))
    if cut and d > cut + min(80, 2 * cut): d = cut + (0 if o['type'] == 'race' else min(TALK_M if talk else QUIET_M, d - cut))
    return d
def obj_min(o, at=None, talk=True):
    """(minutes of the objective for a player who stands at `at`, the place he stands at afterwards)"""
    p = o.get('params') or {}; at = place_km(p.get('start_at')) or at
    t = o.get('time_limit_s') or p.get('seconds') or 0
    if o.get('type') in ALONG + ('wait',) and isinstance(t, (int, float)) and t > 0: return t / 60.0, at
    guess = OBJ_MIN.get(o.get('type'), 1.0); to = place_km(o.get('location') or o.get('target'))
    if o.get('type') not in ROAD_BASE or not at or not to: return guess, to or at
    if is_chase(o): return 0.5, to
    post = place_km(p.get('turning_post')) if isinstance(p.get('turning_post'), str) else None
    way = (metres(at, post) + metres(post, to)) + (max(1, num(p.get('laps'))) - 1) * 2 * metres(post, to) if post else road_m(o, at, to, talk)
    return ROAD_BASE[o['type']] + way / (OX_MPS if p.get('cart') else RACE_MPS if o['type'] == 'race' or p.get('pursuers') else DRIVE_MPS if by_wheel(o) else RUN_MPS) / 60.0, to
def stage_min(s, at=None):
    req = []
    for o in s.get('objectives', []):
        if o.get('optional'): continue
        v, at = obj_min(o, at, talks(s)); req.append((o.get('type') in ALONG, v))
    if not req: return 0.0, at
    if s.get('complete_when') == 'any': return min(v for _, v in req), at
    along = [v for a, v in req if a]; rest = [v for a, v in req if not a]
    t = max(sum(rest), max(along)) if rest and along else sum(rest) + sum(along)
    nx = s.get('next'); back = isinstance(nx, list) and any(b.get('goto') == s['id'] for b in nx)       # a stage that is played N times (a counter)
    return t * (max([1] + [num((b.get('if') or {}).get('value')) for b in nx if (b.get('if') or {}).get('type') == 'counter_at_least']) if back else 1), at
def mission_minutes(m):
    """(minutes of the longest way through, minutes of the longest stretch between retry points, that stretch's stages)"""
    st = {s['id']: s for s in m.get('stages', [])}; best = [0.0, 0.0, []]
    def nexts(s): n = s.get('next'); return [n] if isinstance(n, str) else [b['goto'] for b in n or []]
    def go(sid, tot, stretch, seen, trail, at):
        if sid not in st or sid in seen: best[0] = max(best[0], tot); return
        s = st[sid]; t, at = stage_min(s, at)
        if s.get('checkpoint'): stretch, trail = 0.0, []
        stretch += t; trail = trail + [sid]
        if stretch > best[1]: best[1], best[2] = stretch, trail
        for n in nexts(s): go(n, tot + t, stretch, seen | {sid}, trail, at)
    go(m.get('start_stage'), 0.0, 0.0, frozenset(), [], place_km((m.get('trigger') or {}).get('location') or (m.get('giver') or {}).get('location')))
    return best
# Big missions (doc 26 N1): several files, or several acts of one file, played as one.  Each act is at most 12 minutes, the
# whole 14 to 26 (an id that begins with join_ is two or three small missions in a row: 6 to 14).  The files must fit
# together: a wrong next, a missing title or an act that a way through the file goes round would leave a player in the dark.
ACT_MAX, BIG_MIN, BIG_MAX, JOIN_MIN, JOIN_MAX = 12, 14, 26, 6, 14
def nexts_of(s): n = s.get('next'); return [n] if isinstance(n, str) else [b['goto'] for b in n or []]
def reach(m, without=None):
    """the stages (and pass / fail) a player can come to when one stage is taken out"""
    st = {s['id']: s for s in m.get('stages', [])}; seen, todo = set(), [m.get('start_stage')]
    while todo:
        i = todo.pop()
        if i in seen or i == without: continue
        seen.add(i)
        if i in st: todo += nexts_of(st[i])
    return seen
def act_minutes(m):
    """the longest way through each act of a file, in the order of its acts"""
    st = {s['id']: s for s in m.get('stages', [])}; first = {a['stage']: k + 1 for k, a in enumerate((m.get('big') or {}).get('acts') or [])}; out = [0.0] * (len(first) + 1)
    def go(sid, tot, seen, at, k):
        if sid not in st or sid in seen: return
        if sid in first: k, tot = first[sid], 0.0
        t, at = stage_min(st[sid], at); out[k] = max(out[k], tot + t)
        for n in nexts_of(st[sid]): go(n, tot + t, seen | {sid}, at, k)
    go(m.get('start_stage'), 0.0, frozenset(), place_km((m.get('trigger') or {}).get('location') or (m.get('giver') or {}).get('location')), 0)
    return out
def file_minutes(m): return m['est_minutes'] if m.get('est_minutes') is not None else max(2, int(mission_minutes(m)[0] + 0.5))          # (as the card says it: mission_card.js)
def asks_for(m):
    """the missions whose end this one waits for"""
    req = (m.get('availability') or {}).get('requires') or []; out = set()
    for c in req if isinstance(req, list) else [req]:
        if c.get('type') == 'flag' and str(c.get('flag', '')).endswith('.done'): out.add(c['flag'][:-5])
        if c.get('type') == 'mission_passed': out.add(c.get('mission'))
    return out
def big_faults(ms):
    """(what is wrong with the big missions of these files {id: mission}, what is fine)"""
    bad, fine = [], []; ids = {}
    for i in sorted(ms):
        if ms[i].get('big'): ids.setdefault(ms[i]['big']['id'], []).append(i)
    for big, files in sorted(ids.items()):
        n = len(bad); at = 'big mission %s' % big; B = {i: ms[i]['big'] for i in files}; first = [i for i in files if B[i]['act'] == 1]
        for i in files:
            b = B[i]; acts = b.get('acts') or []; last = b['act'] + len(acts); nx = b.get('next'); nx = [nx] if isinstance(nx, str) else nx or []; st = {s['id']: s for s in ms[i]['stages']}
            if any(b.get(k) != B[files[0]].get(k) for k in ('of', 'title')): bad.append('%s: %s has another title or number of acts than %s' % (at, i, files[0]))
            for w, x in [('title', b['title'])] + ([('hook', b['hook'])] if 'hook' in b else []) + [('act title', a['title']) for a in acts] + [('title of the file', ms[i]['title'])]:
                if not x.get('hi'): bad.append('%s: %s: the %s has no Hindi' % (at, i, w))
            if b['act'] == 1 and not b.get('hook'): bad.append('%s: %s holds act 1 and has no hook' % (at, i))
            if last > b['of']: bad.append('%s: %s goes to act %d of %d' % (at, i, last, b['of']))
            if bool(nx) != (last < b['of']): bad.append('%s: %s ends with act %d of %d and %s' % (at, i, last, b['of'], 'names a next file' if nx else 'names no next file'))
            for x in nx:
                if x not in ms: bad.append('%s: %s: the next file %s is not there' % (at, i, x)); continue
                y = ms[x].get('big') or {}
                if y.get('id') != big or y.get('act') != last + 1: bad.append('%s: %s: the next file %s is not act %d of it' % (at, i, x, last + 1))
                if i not in asks_for(ms[x]): bad.append('%s: %s does not wait for %s (availability.requires)' % (at, x, i))
            if b['act'] > 1 and not any(i in ([z] if isinstance(z, str) else z or []) for z in (B[o].get('next') for o in files)): bad.append('%s: no file leads to %s' % (at, i))
            before = None
            for a in acts:
                s = st.get(a['stage'])
                if not s: bad.append('%s: %s: act stage %s is not there' % (at, i, a['stage'])); continue
                if a['stage'] == ms[i]['start_stage'] or not s.get('checkpoint'): bad.append('%s: %s: act stage %s must be a checkpoint and not the first stage' % (at, i, a['stage']))
                if 'pass' in reach(ms[i], a['stage']): bad.append('%s: %s: there is a way to the end that goes round act stage %s' % (at, i, a['stage']))
                if before and a['stage'] in reach(ms[i], before): bad.append('%s: %s: act stage %s can come before %s' % (at, i, a['stage'], before))
                before = a['stage']
            for k, t in enumerate(act_minutes(ms[i])):
                if int(t + 0.5) > ACT_MAX: bad.append('%s: %s: act %d is about %.1f min, at most %d' % (at, i, b['act'] + k, t, ACT_MAX))
            tot, stretch, trail = mission_minutes(ms[i])
            if int(stretch + 0.5) > 3: bad.append('%s: %s: %.1f min between two retry points, at most about 3 (%s)' % (at, i, stretch, ' > '.join(trail)))
        if len(first) != 1: bad.append('%s: %d files hold act 1' % (at, len(first))); continue
        def ways(i, seen=()):
            if i not in B or i in seen: return [0]
            nx = B[i].get('next'); nx = [nx] if isinstance(nx, str) else nx or []
            return [file_minutes(ms[i]) + r for x in nx for r in ways(x, seen + (i,))] or [file_minutes(ms[i])]
        lo, hi = (JOIN_MIN, JOIN_MAX) if big.startswith('join_') else (BIG_MIN, BIG_MAX); w = ways(first[0])
        if min(w) < lo or max(w) > hi: bad.append('%s: the whole is about %s min, %d to %d asked' % (at, ' or '.join(str(x) for x in sorted(set(w))), lo, hi))
        if len({bool((ms[i].get('replay') or {}).get('allowed')) for i in files}) > 1: warns.append('%s: not all of its files can be replayed, so the Journey offers its acts one by one' % at)
        if len(bad) == n: fine.append('%s: %d acts in %d file(s), about %s min, each act at most %d' % (at, B[first[0]]['of'], len(files), ' or '.join(str(x) for x in sorted(set(w))), ACT_MAX))
    return bad, fine
def cue_faults(m):
    """the new kinds of play (doc 26 N3 to N5): what the schema alone cannot see"""
    bad = []
    for s in m.get('stages', []):
        ob = s.get('objectives', []); P = [(o, o.get('params') or {}) for o in ob]; ways = [p['way'] for o, p in P if 'way' in p and not o.get('optional')]
        if ways and (sorted(set(ways)) != ['a', 'b'] or s.get('complete_when') != 'any'): bad.append('%s: two ways need complete_when any, a goal with way a and one with way b' % s['id'])
        if ob and all('if' in o for o in ob): bad.append('%s: every goal has an "if": the stage could be empty' % s['id'])
        for o, p in P:
            g = p.get('groups') or []; n = sum(x['count'] for x in g)
            if 'hard_men' in p:
                all_ = o.get('count') or n
                if o.get('type') != 'defeat' or not p['hard_men'] < all_: bad.append('%s.%s: hard_men is for a defeat goal and fewer than its %d' % (s['id'], o['id'], all_))
                elif any(re.search(r'\d', str((o.get('hud') or {}).get(l, ''))) and '(%d)' % all_ not in o['hud'][l] for l in ('en', 'hi')): bad.append('%s.%s: its words name a number that hard_men cannot change: write it as (%d)' % (s['id'], o['id'], all_))
            if g and o.get('count') not in (None, n): bad.append('%s.%s: the groups are %d people, the count says %s' % (s['id'], o['id'], n, o['count']))
            for k, x in enumerate(g):
                if x.get('after_felled', 0) > sum(y['count'] for y in g[:k]): bad.append('%s.%s: group %d waits for more felled foes than came before it' % (s['id'], o['id'], k + 1))
    return bad
# Nobody follows a slow man over kilometres (review of the first hour, point 1).  Every follow and escort: the metres from
# where the person stands to the end of the way (params.cut_to_m taken off), his speed, the seconds.  At most about 300 m on
# foot or 650 m on wheels, and at most 2 minutes.  Chapters 1 to 3 must keep it; the later chapters' legs are notes until
# they are cut as well (their list is the work that is left).
LEG_M, LEG_WHEEL_M, LEG_S, LEG_STRICT = 310, 660, 120, 6
OWN_PACE = ('watchers', 'patrols', 'detect_meter_s', 'stay_hidden', 'seen_flag', 'detect_flag', 'half_seen_flag', 'half_flag', 'glance_flag', 'fail_flag',
            'min_distance_m', 'min_gap_m', 'min_m', 'keep_distance_m', 'keep_between_m')         # he keeps his own pace (systems.js OWN_PACE)
def legs(m):
    """(stage, objective, metres, metres per second) of every follow and escort, in the order of the file"""
    at = {}; hero = place_km((m.get('trigger') or {}).get('location') or (m.get('giver') or {}).get('location')); names = {}
    def act(a):
        if a.get('do') in ('spawn_npc', 'spawn_prop'):
            k = place_km(a.get('location')) or hero
            for i in (a.get('id'), 'obj_' + str(a.get('id')), a.get('npc')):
                if i: at[i] = k; names[i] = a.get('id')
    for s in m.get('stages', []):
        ends = []
        for a in s.get('on_enter') or []:
            act(a)
            if a.get('do') == 'set_npc_task' and a.get('task') == 'walk_to' and a.get('location'): ends.append((a['id'], a['location']))
        for o in s.get('objectives', []):
            p = o.get('params') or {}; hero = place_km(p.get('start_at')) or hero
            to = place_km(o.get('location')) or next((place_km(l) for i, l in ends if names.get(o.get('target')) == i or o.get('target') == i), None)
            if o['type'] in ('follow', 'escort') and to:
                frm = at.get(o.get('target')) or hero
                if o['type'] == 'escort' or frm is None: frm = max([x for x in (frm, hero) if x], key=lambda x: metres(x, to), default=None)
                if frm: yield s, o, road_m(o, frm, to, talks(s)), DRIVE_MPS if by_wheel(o) else 1.35 if o['type'] == 'follow' and not is_chase(o) and any(k in p for k in OWN_PACE) else RUN_MPS
                for i in list(at):
                    if names.get(i) == names.get(o.get('target'), o.get('target')): at[i] = to
            if to and not o.get('optional'): hero = to
        for a in s.get('on_exit') or []: act(a)
FAR_TALK_M = 150      # a line waits until the player is near its speaker (25 m); the places of a mission are known only roughly
APART_M = 60          # two who answer each other in one talk: farther apart, and the talk falls silent until the player has walked to the other
def left_speakers(m, apart=False):
    """(stage, conversation, speaker, metres) of every talk that waits for somebody the mission left behind;
    apart: of every talk whose speakers stand far from each other, wherever the player is"""
    at = {}; npc = {}; near = set(); going = {}       # by spawn id: where he is, who he is; who comes to the player by himself (follows, attacks); who walks where
    hero = place_km((m.get('trigger') or {}).get('location') or (m.get('giver') or {}).get('location'))
    talk = {c['id']: c for c in m.get('dialogue') or []}
    def who(i):
        i = str(i); i = i[4:] if i.startswith('obj_') else i
        return [i] if i in at else [k for k in at if npc[k] == i]
    def act(a):
        i = a.get('id')
        if a.get('do') == 'spawn_npc': at[i] = place_km(a.get('location')) or hero; npc[i] = a.get('npc'); near.discard(i); going.pop(i, None)
        for k in who(i) if a.get('do') in ('despawn', 'set_npc_task') else []:
            near.discard(k); going.pop(k, None)
            if a['do'] == 'despawn': at.pop(k)
            elif a.get('task') in ('follow_player', 'fight_player'): near.add(k)
            elif a.get('task') == 'walk_to' and place_km(a.get('location')): going[k] = place_km(a['location'])
    def said(s, cid):
        c = talk.get(cid) or {}
        if apart:
            if c.get('kind') == 'cutscene': return           # (whoever is missing there is fetched: scene_cast.js)
            rides = {}          # who rides with the player to a goal of this stage is heard there too (Karna calls to Arjuna's car as he drives at it)
            for o in s.get('objectives', []):
                i = (o.get('params') or {}).get('passenger')
                for k in who(i) if i and place_km(o.get('location')) else []: rides.setdefault(npc[k], []).append(place_km(o['location']))
            here = [(sp, rides.get(sp, []) + [hero if k in near else at[k] for k in at if npc[k] == sp and (k in near or at[k])]) for sp in sorted({l.get('speaker') for l in c.get('lines', [])})]
            far = [(min(metres(x, y) for x in p if x for y in q if y), a, b) for a, p in here for b, q in here if a < b and any(p) and any(q)]
            if far and max(far)[0] > max(APART_M, c.get('max_distance_m') or 0): yield s, cid, '%s and %s' % max(far)[1:], max(far)[0]
            return
        for sp in sorted({l.get('speaker') for l in c.get('lines', [])}) if c.get('kind') != 'cutscene' and hero else []:
            ks = [k for k in at if npc[k] == sp]
            if ks and not any(k in near or not at[k] or metres(at[k], hero) <= max(FAR_TALK_M, c.get('max_distance_m') or 0) for k in ks): yield s, cid, sp, min(metres(at[k], hero) for k in ks)
    for s in m.get('stages', []):
        hero = next((place_km((o.get('params') or {}).get('start_at')) for o in s.get('objectives', []) if (o.get('params') or {}).get('start_at')), None) or hero
        for a in s.get('on_enter') or []: act(a)
        for a in s.get('on_enter') or []:
            if a.get('do') == 'play_dialogue': yield from said(s, a.get('conversation'))
        for o in s.get('objectives', []):
            p = o.get('params') or {}; to = place_km(o.get('location'))
            if to and not o.get('optional'):
                hero = to
                for i in [p.get('passenger')] + list((p.get('boat_ride') or {}).get('with') or []):          # who rides or rows along
                    for k in who(i) if i else []: at[k] = to
                if o['type'] in ('follow', 'escort', 'race'):
                    for i in [o.get('target')] + list(p.get('rivals') or []):
                        for k in who(i): at[k] = to
        at.update(going); going.clear()
        for k in near: at[k] = hero
        for a in s.get('on_exit') or []:
            if a.get('do') == 'play_dialogue': yield from said(s, a.get('conversation'))
            act(a)
# talks whose speakers may stand apart: mission.stage.conversation, and why
APART_OK = {
    'ch08_the_abhira_wells.abhira_camp.c_angry_camp': 'kept until the player is at the wells; Kshema walks with him',
    'ch08_the_treasure_home.the_procession.c_crowd': 'kept until the player is on the royal road; Kshema walks with him',
    'ch09_the_first_honour.the_son.c_orders_son': 'the order is given at once, the rest waits for the player at the Chedi camp',
    'ch12_deed_herds_of_matsya.to_the_pass.c_pass': 'kept until the player is at the pass; Nila walks with him',
    'ch13_deed_envoys_road.ferry_bank.c_ferry_fight': 'kept until the player is at the ferry, where the leader of the hired men stands; Dridha and Kshema ride with him',
    'ch13_deed_envoys_road_scout.vrikasthala.c_headman': 'kept until the player is with the headman; Dridha walks with him',
    'ch13_sanjayas_embassy_k.night_road.c_dasyus': 'kept until the player is at the thicket, where the robber chief stands; Sanjaya drives with him',
    'ch13_sanjayas_embassy_p.dawn_road.c_dasyus': 'kept until the player is at the thicket, where the robber chief stands; Sanjaya and Kshema go with him',
    'ch14_the_grandsires_secret_k.day10.c_day10': 'Shikhandi calls to Bhishma from the field; Bhadra and Kshema walk with the player, who guards the wheel there',
    'ch14_the_grandsires_secret_p.day10.c_day10': 'kept until the player is on the field, where Shikhandi stands; Suketu and Kshema walk with him',
    'ch16_the_road_of_the_women.gate.c_gate': 'kept until the player is at the gate; Yuyutsu rides with him',
    'ch17_deed_night_raid.p_fire.c_p_fire': 'Nila speaks at the player\'s side, the rest waits for him at the cook lines',
    'ch17_the_guest_by_night.the_corridor.c_corridor': 'Vidura speaks at the gate, the rest waits for the player beside the women in the corridor',
}
if regions and loc_by_id:
    split = {}
    for f in sorted(os.listdir(mdir)):
        if not f.endswith('.json'): continue
        try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
        except Exception: continue
        for s, c, n, d in left_speakers(m, True): split['%s.%s.%s' % (m['id'], s['id'], c)] = '%s, %d m apart' % (n, d)
    for k in sorted(split): check(k in APART_OK, '%s: who speaks with each other stands together (%s)' % (k, split[k]))
    for k in sorted(APART_OK): check(k in split, '%s is still apart, or its line in APART_OK can go' % k)
    far_talk = []
    for f in sorted(os.listdir(mdir)):
        if not f.endswith('.json'): continue
        try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
        except Exception: continue
        ch = m.get('chapter'); bad = ['%s.%s waits for %s, %d m away' % (s['id'], c, n, d) for s, c, n, d in left_speakers(m)]
        if isinstance(ch, int) and ch <= LEG_STRICT: check(not bad, '%s: whoever speaks is where the player is' % f + ('' if not bad else ' (%s)' % '; '.join(bad)))
        else: far_talk += ['%s %s' % (f, b) for b in bad]
    for b in far_talk: warn('speaker left behind (let him follow the player, or spawn him there): ' + b)
    # "You left ...": a rule that fails the mission when the player is too far from a place, and a goal that leads him there.
    # And the rules with only an "entity": the distance is measured from it to an npc or a place, none is named, so they never fire.
    def conds(c):
        if isinstance(c, dict):
            if c.get('type') in ('all', 'any'):
                for x in c.get('of') or []: yield from conds(x)
            else: yield c
    dead = []
    for f in sorted(os.listdir(mdir)):
        if not f.endswith('.json'): continue
        try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
        except Exception: continue
        bad = []
        for s in m.get('stages', []):
            for x in (s.get('fail') or []) + (m.get('global_fail') or []):
                for c in conds(x.get('when')):
                    if c.get('type') != 'distance_greater' or not c.get('location') or c.get('entity') or c.get('npc'): continue
                    for o in s.get('objectives', []):
                        d = metres(place_km(o.get('location')), place_km(c['location']))
                        if d and d > c['meters'] and not o.get('optional'): bad.append('%s.%s is %d m from %s, "%s" at %d m' % (s['id'], o['id'], d, c['location'], x['id'], c['meters']))
        check(not bad, '%s: no goal lies farther from a place than its own fail rule allows' % f + ('' if not bad else ' (%s)' % '; '.join(bad)))
        for x in (m.get('global_fail') or []) + [x for s in m.get('stages', []) for x in s.get('fail') or []]:
            for c in conds(x.get('when')):
                if c.get('type') in ('distance_greater', 'distance_less') and c.get('entity') and not c.get('npc') and not c.get('location'): dead.append('%s %s: %s %s, %s m' % (f, x['id'], c['type'], c['entity'], c.get('meters')))
    for b in dead: warn('this fail rule never fires (it names no npc or place to measure to): ' + b)
    long_legs = []
    for f in sorted(os.listdir(mdir)):
        if not f.endswith('.json'): continue
        try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
        except Exception: continue
        ch = m.get('chapter'); bad = []
        for s, o, d, v in legs(m):
            if is_chase(o): continue
            if d > (LEG_WHEEL_M if by_wheel(o) else LEG_M) or d / v > LEG_S: bad.append('%s %s.%s: %d m at %.1f m/s, %d s' % (o['type'], s['id'], o['id'], d, v, d / v))
        if (isinstance(ch, int) and ch <= LEG_STRICT) or f.startswith('side_'): check(not bad, '%s: no follow or escort is longer than about %d m or 2 minutes' % (f, 300) + ('' if not bad else ' (%s)' % '; '.join(bad)))
        else: long_legs += ['%s %s' % (f, b) for b in bad]
    for b in long_legs: warn('long leg, to be cut (params.cut_to_m): ' + b)
every = {}
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: every[f[:-5]] = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
ok_ids = {i for i in every if not any(V.iter_errors(every[i]))}; big_bad, big_fine = big_faults({i: m for i, m in every.items() if i in ok_ids})
for b in big_fine: check(True, b)
for b in big_bad: check(False, b)
for i in sorted(ok_ids):
    for b in cue_faults(every[i]): check(False, '%s.json: %s' % (i, b))
def _bigtest():
    """the big-mission checks themselves: a pair that fits has no fault, each broken one has its own"""
    T = lambda s: {'en': s, 'hi': s}; W = lambda n, s: [{'id': 'w%d' % n, 'type': 'wait', 'hud': T('Wait'), 'params': {'seconds': s}}]
    def pair():
        a = {'id': 'ch01_a', 'title': T('A'), 'start_stage': 'a1', 'stages': [{'id': 'a%d' % k, 'checkpoint': True, 'objectives': W(k, 160), 'next': 'a%d' % (k + 1) if k < 5 else 'pass'} for k in range(1, 6)], 'big': {'id': 'x', 'act': 1, 'of': 3, 'next': 'ch01_b', 'title': T('X'), 'hook': T('Go'), 'acts': [{'stage': 'a3', 'title': T('A2')}]}}
        b = {'id': 'ch01_b', 'title': T('B'), 'start_stage': 'b1', 'availability': {'requires': [{'type': 'flag', 'flag': 'ch01_a.done', 'equals': True}]}, 'stages': [{'id': 'b1', 'checkpoint': True, 'objectives': W(1, 170), 'next': 'pass'}], 'big': {'id': 'x', 'act': 3, 'of': 3, 'title': T('X')}}
        return {'ch01_a': a, 'ch01_b': b}
    out = [('a pair that fits', lambda p: None, None)]
    def add(w, f, say): out.append((w, f, say))
    add('a next file that is not there', lambda p: p['ch01_a']['big'].update(next='ch01_c'), 'is not there'); add('no next file', lambda p: p['ch01_a']['big'].pop('next'), 'names no next file')
    add('a next file that waits for nobody', lambda p: p['ch01_b'].pop('availability'), 'does not wait'); add('a wrong act number', lambda p: p['ch01_b']['big'].update(act=2), 'is not act 3')
    add('no hook', lambda p: p['ch01_a']['big'].pop('hook'), 'no hook'); add('no Hindi', lambda p: p['ch01_a']['big'].update(title={'en': 'X'}), 'no Hindi')
    add('an act stage without a checkpoint', lambda p: p['ch01_a']['stages'][2].pop('checkpoint'), 'must be a checkpoint'); add('a way round an act', lambda p: p['ch01_a']['stages'][1].update(next=[{'if': {}, 'goto': 'a4'}, {'goto': 'a3'}]), 'goes round')
    add('an act of 14 minutes', lambda p: p['ch01_a']['stages'][3]['objectives'][0]['params'].update(seconds=600), 'at most 12'); add('a whole that is too short', lambda p: [s['objectives'][0]['params'].update(seconds=60) for s in p['ch01_a']['stages']], 'the whole is about')
    for w, f, say in out:
        p = pair(); f(p); b, _ = big_faults(p); check(not b if say is None else any(say in x for x in b), 'the check of big missions, %s: %s' % (w, 'no fault' if say is None else 'it is seen') + ('' if (not b if say is None else any(say in x for x in b)) else ' -- %s' % b))
    S = lambda **k: {'stages': [dict({'id': 's', 'objectives': [{'id': 'a', 'type': 'go_to', 'params': {'way': 'a'}}, {'id': 'b', 'type': 'go_to', 'params': {'way': 'b'}}], 'complete_when': 'any'}, **k)]}
    check(not cue_faults(S()) and cue_faults(S(complete_when='all')) and cue_faults(S(objectives=[{'id': 'a', 'if': {}}])) and cue_faults(S(objectives=[{'id': 'a', 'count': 3, 'params': {'groups': [{'count': 2, 'from': 'loc_a'}, {'count': 1, 'from': 'loc_a', 'after_felled': 3}]}}]))
          , 'the check of the new kinds of play sees a way without its other, an empty stage and a group that never comes')
    H = lambda n, en='Hold (5)', t='defeat': S(objectives=[{'id': 'a', 'type': t, 'count': 5, 'hud': {'en': en, 'hi': en}, 'params': {'hard_men': n}}])
    check(not cue_faults(H(3)) and cue_faults(H(5)) and cue_faults(H(3, 'Hold 5 men')) and cue_faults(H(3, t='go_to')), 'the check of hard_men sees too many men, a number in the words that would stay wrong, and a goal that is no fight')
    A = lambda **k: not list(Draft202012Validator({'$ref': '#/$defs/action', '$defs': schema['$defs']}).iter_errors(k)); O = lambda **k: not list(Draft202012Validator({'$ref': '#/$defs/objective', '$defs': schema['$defs']}).iter_errors(dict({'id': 'o', 'type': 'defeat', 'hud': {'en': 'x'}}, **k)))
    good = [A(do='set_music', value='chase'), A(do='set_music', sting='conch'), A(do='look', location='loc_a', seconds=2, m=20), A(do='look', target='crocodile'), A(do='spawn_npc', **{'if': {'type': 'flag', 'flag': 'a.b'}}), O(**{'if': {'type': 'flag', 'flag': 'a.b'}}), O(params={'groups': [{'count': 2, 'from': 'loc_a', 'after_s': 5}], 'quiet': True, 'alarm_flag': 'ch01.cry', 'mount': 'elephant', 'anything': 3}), O(params={'way': 'b', 'hands': 'hush', 'lure': True})]
    wrong = [A(do='set_music', value='loud'), A(do='set_music'), A(do='look', seconds=2), A(do='look', location='loc_a', target='x'), A(do='set_flag', flag='a.b', sting='conch'), O(params={'way': 'c'}), O(params={'hands': 'clap'}), O(params={'groups': [{'count': 2}]}), O(params={'groups': [{'count': 1, 'from': 'loc_a', 'after_s': 1, 'after_felled': 1}]})]
    check(all(good) and not any(wrong), 'the schema takes the new fields N2 to N9 and refuses wrong ones (%s %s)' % (good.count(True), wrong.count(False)))
_bigtest()
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    total, stretch, trail = mission_minutes(m)
    est = m.get('est_minutes')
    if est is None: est = max(2, int(total + 0.5))      # rounded as the card rounds (Math.round)
    if m.get('kind') == 'story' and not m.get('big'):          # (a file of a big mission is measured act by act: above)
        # the roads count since the review of the first hour: chapters 1 to 3 keep the limits, the later ones are notes until their roads are cut
        say = check if (m.get('chapter') or 0) <= LEG_STRICT else (lambda ok, msg: check(True, msg) if ok else warn('too long with its roads: ' + msg))
        say(est <= 12, '%s: about %s min, at most 12 for a story mission (doc 18 MS4)' % (f, est))
        if say is check or est <= 12: say(int(stretch + 0.5) <= 3, '%s: at most about 3 min between retry points (longest: %.1f min, %s)' % (f, stretch, ' > '.join(trail)))
    # fail tips name fails the mission has (doc 18 MS3)
    tips = m.get('fail_tips') or {}
    if tips:
        ids = {x['id'] for x in m.get('global_fail', [])} | {x['id'] for s in m.get('stages', []) for x in s.get('fail', [])}
        ids |= {'objective_' + o['id'] for s in m.get('stages', []) for o in s.get('objectives', [])}      # a failed objective (mission.js)
        bad = sorted(k for k in tips if k != 'any' and k not in ids)
        check(not bad, '%s: every fail_tips key is a fail of the mission' % f + ('' if not bad else ' (unknown: %s)' % ', '.join(bad)))
# remembered choices and their payoffs (doc 18 CE2): a choice someone will remember names at least one payoff; every
# payoff id is defined once, by a mission of the same or a later chapter, at one of its stages; every payoff is named
remembers = []; payoffs = {}
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    sids = {s['id'] for s in m.get('stages', [])}
    for p in m.get('payoffs', []):
        check(p['id'] not in payoffs, '%s: payoff %s is defined once' % (f, p['id']))
        check(p['stage'] in sids, '%s: payoff %s is said at a stage of the mission (%s)' % (f, p['id'], p['stage']))
        check(bool(p['text'].get('hi')), '%s: payoff %s has its Hindi line' % (f, p['id']))
        payoffs[p['id']] = (m['id'], m.get('chapter') or 0)
    for c in m.get('dialogue', []):
        for ch in c.get('choices', []):
            if 'remember' in ch or 'payoff_ids' in ch: remembers.append((m['id'], m.get('chapter') or 0, c['id'], ch))
named = set()
for mid, chn, conv, ch in remembers:
    ids = ch.get('payoff_ids') or []
    check('remember' in ch and len(ids) >= 1, '%s %s.%s: a remembered choice names at least one payoff' % (mid, conv, ch['id']))
    for i in ids:
        named.add(i)
        check(i in payoffs, '%s %s.%s: payoff %s exists' % (mid, conv, ch['id'], i))
        if i in payoffs: check(payoffs[i][1] >= chn and payoffs[i][0] != mid, '%s %s.%s: payoff %s comes later (%s)' % (mid, conv, ch['id'], i, payoffs[i][0]))
check(not (set(payoffs) - named), 'every payoff is named by a remembered choice' + ('' if not (set(payoffs) - named) else ' (not named: %s)' % ', '.join(sorted(set(payoffs) - named))))
check(6 <= len(payoffs) <= 12, 'remembered choices are rare: %d payoffs over the game (doc 18 CE2)' % len(payoffs))
# approaches (doc 18 MS9, the plan card): a mission with approaches lets the player choose them (a choose objective with
# params.from "approaches", or a reply that sets the flag "approach"); a story mission's ways have a short change line in
# English and Hindi and a Dharma lean; every prep mission a way names exists, is kind prep, opens the way (requires) and
# closes once the mission is passed (so it never waits on the map after it)
kinds = {}
for f in sorted(os.listdir(mdir)):
    if f.endswith('.json'):
        try: x = json.load(open(os.path.join(mdir, f), encoding='utf-8')); kinds[x['id']] = (x.get('kind'), x)
        except Exception: pass
for mid, (kind, m) in sorted(kinds.items()):
    aps = m.get('approaches') or []
    if not aps: continue
    objs = [o for s in m.get('stages', []) for o in s.get('objectives', [])]
    by_card = any(o.get('type') == 'choose' and (o.get('params') or {}).get('from') == 'approaches' for o in objs)
    by_reply = any(a.get('do') == 'set_flag' and a.get('flag') == 'approach' for k, v in walk(m.get('dialogue', [])) if k == 'effects' for a in v)
    check(by_card or by_reply, '%s: its approaches can be chosen (a choose objective from approaches, or a reply that sets "approach")' % mid)
    if kind == 'story':
        check(2 <= len(aps) <= 3, '%s: a story mission offers 2 or 3 ways (%d)' % (mid, len(aps)))
        for a in aps:
            ch = a.get('change') or {}
            check(bool(ch.get('en')) and bool(ch.get('hi')) and len(ch['en'].split()) <= 10, '%s approach %s: a change line of at most 10 words, in English and Hindi' % (mid, a['id']))
            check(isinstance(a.get('dharma'), int), '%s approach %s: says its Dharma lean' % (mid, a['id']))
    for a in aps:
        for pm in a.get('prep_missions') or []:
            check(pm in kinds and kinds[pm][0] == 'prep', '%s approach %s: prep %s exists and is kind prep' % (mid, a['id'], pm))
            if kind == 'story' and pm in kinds:
                req = kinds[pm][1].get('availability', {}).get('requires', [])
                check(any(r.get('type') == 'mission_passed' and r.get('mission') == pm for r in a.get('requires') or []), '%s approach %s: opens when %s is passed' % (mid, a['id'], pm))
                check(any(r.get('type') == 'not' and any(x.get('type') == 'mission_passed' and x.get('mission') == mid for x in r.get('of', [])) for r in req), '%s: closes once %s is passed' % (pm, mid))
# hero balance (doc 16 MC4): story missions by the hero the player plays stay within 3 points of 40 / 30 / 30
by_hero = {}
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    if any(str(r.get('flag', '')).startswith('door.') for r in (m.get('availability') or {}).get('requires', []) if isinstance(r, dict)): continue          # (the last missions of the endings: each opens by its door, and one player is given only one of them for each hero)
    if m.get('kind') == 'story': h = (m.get('player') or {}).get('start_as'); by_hero[h] = by_hero.get(h, 0) + 1
total = sum(by_hero.get(h, 0) for h in ('p_sainik', 'p_bhanu', 'p_vasanti'))
for h, want in (('p_sainik', 40), ('p_bhanu', 30), ('p_vasanti', 30)):
    pct = 100.0 * by_hero.get(h, 0) / total if total else 0.0
    check(abs(pct - want) <= 3, 'hero balance: %s has %d of %d story missions (%.1f%%, aim %d%% +-3)' % (h, by_hero.get(h, 0), total, pct, want))
# a stage that goes on elsewhere after a lost game: without lost_flag the lost game fails the mission and nobody sees that way
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    for st in m.get('stages') or []:
        for o in st.get('objectives') or []:
            p = o.get('params') or {}; c = p.get('wins_counter')
            if o.get('type') != 'minigame' or o.get('optional') or not c or not isinstance(st.get('next'), list): continue
            asks = any((n.get('if') or {}).get('type') == 'counter_at_least' and (n.get('if') or {}).get('counter') == c for n in st['next'])
            check(not asks or p.get('lost_flag') or p.get('lose_flag'), '%s %s: the way after a lost game can be reached (lost_flag)' % (f[:-5], o['id']))
# a countdown that runs on over a checkpoint: Retry gives back what was left there, at least half of it (mission.js keptTimer); listed,
# so that whoever writes a stage sees it
over = []
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    starts = lambda st: {a.get('timer') for a in st.get('on_enter', []) if a.get('do') == 'start_timer'}
    known = {a.get('timer') for st in m.get('stages', []) for a in st.get('on_enter', []) + st.get('on_exit', []) if a.get('do') == 'start_timer'}
    for st in m.get('stages', []):
        watched = set(re.findall(r'"type": "timer_expired", "timer": "([^"]+)"', json.dumps(st.get('fail') or [])))
        check(watched <= known, '%s %s: every countdown it can fail by is started somewhere' % (f[:-5], st['id']))
        if st.get('checkpoint'): over += ['%s %s (%s)' % (f[:-5], st['id'], t) for t in sorted(watched - starts(st))]
for o in over: warn('countdown runs on over a checkpoint: ' + o)
# a stage that begins in the dark (fade_out ... fade_in): what changes the picture lies in it, and the scene or the hint after it is there when it is
# light again (preview/src/game/dark.js; seven stages went dark and light and only then into the evening)
n = 0; SEEN = ('set_time', 'set_weather', 'spawn_npc', 'spawn_prop', 'despawn')
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    for st in m.get('stages', []):
        for k in ('on_enter', 'on_exit'):
            do = [a.get('do') for a in st.get(k) or []]; o, i = do.count('fade_out'), do.count('fade_in')
            if not o and not i: continue
            n += 1; at = '%s %s %s' % (f[:-5], st['id'], k); good = o == i == 1 and do.index('fade_out') < do.index('fade_in')
            check(good, '%s: one fade_out and one fade_in after it' % at)
            if not good: continue
            p, q = do.index('fade_out'), do.index('fade_in'); out = [d for d in do[:p] + do[q + 1:] if d in SEEN]
            check(any(d in SEEN for d in do[p:q]) and not out, '%s: what changes the picture lies in the dark%s' % (at, ': not ' + ', '.join(out) if out else ''))
            check(not any(d.startswith('play_') for d in do[p:q]), '%s: no scene begins in the dark' % at)
check(n >= 27, 'stages that begin in the dark: %d' % n)
# medals and outcomes that tell the truth
sys.path.insert(0, os.path.join(REPO, 'tests'))
import test_medals_true
seen, untrue = test_medals_true.faults()
for b in untrue: check(False, b[-1])
check(seen > 500, 'medals and outcomes: %d looked at, %d faults' % (seen, len(untrue)))
print('\n%d checks failed, %d notes' % (len(fails), len(warns)) if fails else '\nall checks passed (%d notes)' % len(warns))
sys.exit(1 if fails else 0)
