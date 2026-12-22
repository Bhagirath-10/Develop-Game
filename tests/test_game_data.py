"""Checks of the game data (no Blender): every mission validates against game/schema/mission.schema.json, its stage graph
is whole (start stage exists, every "next"/"on_fail" stage exists, every stage can be reached), every conversation it
plays exists, ids match file names and are unique, chapters are 1..18; when the roster and the regions exist, the
characters and places named by missions are checked against them: npc_<roster id> or npc_x_<extra>, and every loc_ id
in game/world/locations.json when that file exists; the replay field follows doc 02 B11 (one-time choices are
never replayable); story missions by hero stay within 3 points of 40 / 30 / 30 (doc 16 MC4); a story mission's
length is at most 12 minutes with at most about 3 minutes between retry points (doc 18 MS4); fail_tips name the mission's own fails (MS3);
a remembered choice names payoffs that a later mission defines at one of its stages, and every payoff is named (CE2);
an army block (wave 8) names only stages of its mission."""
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
OBJ_MIN = {'watch_cutscene': 0.6, 'talk_to': 0.4, 'choose': 0.3, 'wait': 0.5, 'recite': 0.8, 'go_to': 1.0, 'deliver': 1.2, 'collect': 1.0,
           'escort': 1.5, 'follow': 1.5, 'defeat': 1.5, 'defend': 2.0, 'survive': 2.0, 'race': 2.0, 'drive_chariot': 1.5, 'minigame': 1.5,
           'hit_targets': 1.5, 'reach_unseen': 1.5}
ALONG = ('defend', 'survive')
def obj_min(o):
    t = o.get('time_limit_s') or (o.get('params') or {}).get('seconds') or 0
    if o.get('type') in ALONG + ('wait',) and isinstance(t, (int, float)) and t > 0: return t / 60.0
    return OBJ_MIN.get(o.get('type'), 1.0)
def stage_min(s):
    req = [o for o in s.get('objectives', []) if not o.get('optional')]
    if not req: return 0.0
    if s.get('complete_when') == 'any': return min(obj_min(o) for o in req)
    along = [obj_min(o) for o in req if o.get('type') in ALONG]; rest = [obj_min(o) for o in req if o.get('type') not in ALONG]
    return max(sum(rest), max(along)) if rest and along else sum(rest) + sum(along)
def mission_minutes(m):
    """(minutes of the longest way through, minutes of the longest stretch between retry points, that stretch's stages)"""
    st = {s['id']: s for s in m.get('stages', [])}; best = [0.0, 0.0, []]
    def nexts(s): n = s.get('next'); return [n] if isinstance(n, str) else [b['goto'] for b in n or []]
    def go(sid, tot, stretch, seen, trail):
        if sid not in st or sid in seen: best[0] = max(best[0], tot); return
        s = st[sid]; t = stage_min(s)
        if s.get('checkpoint'): stretch, trail = 0.0, []
        stretch += t; trail = trail + [sid]
        if stretch > best[1]: best[1], best[2] = stretch, trail
        for n in nexts(s): go(n, tot + t, stretch, seen | {sid}, trail)
    go(m.get('start_stage'), 0.0, 0.0, frozenset(), [])
    return best
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    try: m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    except Exception: continue
    total, stretch, trail = mission_minutes(m)
    est = m.get('est_minutes')
    if est is None: est = max(2, int(total + 0.5))      # rounded as the card rounds (Math.round)
    if m.get('kind') == 'story':
        check(est <= 12, '%s: about %s min, at most 12 for a story mission (doc 18 MS4)' % (f, est))
        check(int(stretch + 0.5) <= 3, '%s: at most about 3 min between retry points (longest: %.1f min, %s)' % (f, stretch, ' > '.join(trail)))
    # fail tips name fails the mission has (doc 18 MS3)
    tips = m.get('fail_tips') or {}
    if tips:
        ids = {x['id'] for x in m.get('global_fail', [])} | {x['id'] for s in m.get('stages', []) for x in s.get('fail', [])}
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
    if m.get('kind') == 'story': h = (m.get('player') or {}).get('start_as'); by_hero[h] = by_hero.get(h, 0) + 1
total = sum(by_hero.get(h, 0) for h in ('p_sainik', 'p_bhanu', 'p_vasanti'))
for h, want in (('p_sainik', 40), ('p_bhanu', 30), ('p_vasanti', 30)):
    pct = 100.0 * by_hero.get(h, 0) / total if total else 0.0
    check(abs(pct - want) <= 3, 'hero balance: %s has %d of %d story missions (%.1f%%, aim %d%% +-3)' % (h, by_hero.get(h, 0), total, pct, want))
print('\n%d checks failed, %d notes' % (len(fails), len(warns)) if fails else '\nall checks passed (%d notes)' % len(warns))
sys.exit(1 if fails else 0)
