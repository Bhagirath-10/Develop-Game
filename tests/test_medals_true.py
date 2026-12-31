"""Medals and outcomes that tell the truth (no Blender, no browser): every flag and every counter that a medal or an
outcome of a mission tests must be set by something: an action of the missions (set_flag, add_counter, start_timer, the
flags of a reward), or an objective of the mission whose parameter the running code really reads for that type.  What the
code reads is taken from the code itself: preview/src/game/mission.js (countInto, setFlagParam, the flag lists) class by
class, and the table TALLIES of preview/src/game/tallies.js.  Run: python3 tests/test_medals_true.py  (test_game_data.py
runs it too).  And: a medal that names a time runs that clock, and no way through a mission gives one for nothing."""
import glob, json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(REPO, 'preview', 'src')
def read(*p): return open(os.path.join(SRC, *p), encoding='utf-8').read()
STR = re.compile(r"'([a-z_0-9]+)'")

def mission_params():
    """{objective type: names of the parameters that hold a flag or counter which mission.js sets for this type}"""
    js = read('game', 'mission.js')
    lists = {n: set(STR.findall(v)) for n, v in re.findall(r"^const ([A-Z_]+) = \[([^\]]*)\];", js, re.M)}
    body = {}; base = {}
    for m in re.finditer(r"^(?:export )?class (\w+)(?: extends (\w+))? \{(.*?)^(?:\}|(?:export )?class )", js.replace('class Follow extends TargetReachesPlace {}', '').replace('class Escort extends TargetReachesPlace {}', ''), re.M | re.S):
        base[m.group(1)], body[m.group(1)] = m.group(2), m.group(3)
    base['Follow'] = base['Escort'] = 'TargetReachesPlace'; body['Follow'] = body['Escort'] = ''
    def of(text):
        out = set()
        for call in re.findall(r"(?:countInto|setFlagParam|PFirst)\(((?:[^()]|\([^()]*\))*)\)", text):
            out |= set(STR.findall(call))
            for n in re.findall(r"\.\.\.([A-Z_]+)", call): out |= lists.get(n, set())
        if 'DONE_FLAGS' in text: out |= lists['DONE_FLAGS']
        return out
    def cls(c): return of(body.get(c, '')) | (cls(base[c]) if base.get(c) else set())
    types = dict(re.findall(r"(\w+): (\w+)", re.search(r"export const OBJECTIVES = \{(.*?)\};", js, re.S).group(1)))
    out = {t: {p for p in cls(c) if re.search('flag|counter|count_|_in$', p)} for t, c in types.items()}
    unseen = {p for p in of(body['Unseen']) if p != 'fail_flag'}
    for t in out: out[t] |= unseen                     # any objective with a seen / half seen parameter has watchers (Unseen.for)
    for t in ('wait', 'defend'): out[t] |= of(body['Post'])
    for p in ('hands_flag', 'hands_good_counter', 'hands_fail_flag'):          # (what his hands do in a wait: wait_hands.js)
        if p in read('game', 'wait_hands.js'): out['wait'].add(p)
    if 'params.flood_flag' in read('game', 'flood.js'):          # (a beam of the flood hits him: any goal that brings the water)
        for t in out: out[t].add('flood_flag')
    out['race'].add('lead_flag'); out['reach_unseen'].add('fail_flag')
    return out

def tally_params():
    """the parameters of tallies.js: {parameter: types it is read for, or None for every type}"""
    t = re.search(r"export const TALLIES = \{(.*?)^\};", read('game', 'tallies.js'), re.S | re.M)
    out = {}
    for name, rest in re.findall(r"^  (\w+): \{([^\n]*)\},", t.group(1), re.M):
        only = re.search(r"only: \[([^\]]*)\]", rest); out[name] = set(STR.findall(only.group(1))) if only else None
    return out

def tested(cond):
    """(kind, name) of every flag, counter and timer a condition tests"""
    if isinstance(cond, dict):
        t = cond.get('type')
        if t == 'flag': yield 'flag', cond.get('flag')
        elif t == 'counter_at_least': yield 'counter', cond.get('counter')
        elif t == 'timer_expired': yield 'timer', cond.get('timer')
        elif t == 'objective_done': yield 'objective', cond.get('objective')
        for v in cond.values(): yield from tested(v)
    elif isinstance(cond, list):
        for v in cond: yield from tested(v)

def actions(x):
    if isinstance(x, dict):
        if 'do' in x: yield x
        for v in x.values(): yield from actions(v)
    elif isinstance(x, list):
        for v in x: yield from actions(v)

def rewards(x, key=None):
    if isinstance(x, dict):
        if key == 'rewards': yield from (x.get('flags') or {})
        for k, v in x.items(): yield from rewards(v, k)
    elif isinstance(x, list):
        for v in x: yield from rewards(v)

def param_names(m, reads, tallies):
    """names set through an objective's parameters: {name: 'flag' | 'counter'}, and the dead ones {name: why}"""
    live, dead = {}, {}
    for s in m.get('stages', []):
        fails = [n for f in s.get('fail', []) for k, n in tested(f.get('when')) if k in ('flag', 'counter')]
        for o in s.get('objectives', []):
            p = o.get('params') or {}; t = o.get('type')
            watched = t == 'reach_unseen' or any(k in p for k in ('watchers', 'patrols', 'detect_meter_s', 'seen_flag', 'detect_flag', 'half_seen_flag', 'half_flag', 'glance_flag', 'stay_hidden'))
            for k, v in p.items():
                name = v.get('flag') or v.get('counter') if isinstance(v, dict) else v
                if not isinstance(name, str): continue
                ok = k in reads.get(t, ()) or (k in tallies and (tallies[k] is None or t in tallies[k]))
                if ok: live[name] = 'flag' if 'flag' in k else 'counter'
                else: dead.setdefault(name, "the parameter %s of %s (%s) is not read by the code" % (k, o.get('id'), t))
            if watched:
                for n in fails: live.setdefault(n, None)                       # seen sets the stage's first fail flag / counter
                seen = p.get('seen_flag') or p.get('detect_flag') or next(iter(fails), None)
                if seen and not any(k in p for k in ('half_seen_flag', 'half_flag', 'glance_flag')): live[seen.split('.')[0] + '.half_seen'] = 'flag'
    return live, dead

NUM = {w: i for i, w in enumerate('zero one two three four five six seven eight nine ten'.split())}
HNUM = dict(zip('एक दो तीन चार पाँच छह सात आठ नौ दस'.split(), range(1, 11)))
def said_seconds(text):
    """the time a medal's text names, in seconds (in 45 seconds, within two and a half minutes, in 2½ minutes), else None"""
    m = re.search(r"\b(?:in|within|under)\s+(?:under\s+)?(half a|\d+(?:\.\d+)?|[a-z]+)( and a half)?\s+(second|minute)s?\b", re.sub(r'(\d)½', r'\1.5', text.lower()))
    if not m: return None
    v = 0.5 if m.group(1) == 'half a' else float(m.group(1)) if m.group(1)[0].isdigit() else 1 if m.group(1) == 'a' else NUM.get(m.group(1))
    return None if v is None else (v + (0.5 if m.group(2) else 0)) * (60 if m.group(3) == 'minute' else 1)
def said_seconds_hi(text):
    """the same in the Hindi text (45 सेकंड, ढाई मिनट, साढ़े तीन मिनट); a time to spare (बचाकर) is another"""
    m = re.search(r"(साढ़े )?(\d+|आधे|डेढ़|ढाई|%s) (सेकंड|मिनट)" % '|'.join(HNUM), text)
    if not m or 'बचाकर' in text: return None
    v = float(m.group(2)) if m.group(2).isdigit() else {'आधे': 0.5, 'डेढ़': 1.5, 'ढाई': 2.5}.get(m.group(2)) or HNUM[m.group(2)]
    return (v + (0.5 if m.group(1) else 0)) * (60 if m.group(3) == 'मिनट' else 1)

def times(m):
    """{('timer' | 'flag', name): seconds} of the timers and late flags of a mission"""
    out = {}
    for a in actions(m):
        if a['do'] == 'start_timer' and a.get('seconds'): out[('timer', a.get('timer'))] = a['seconds']
    for s in m.get('stages', []):
        for o in s.get('objectives', []):
            p = o.get('params') or {}
            if isinstance(p.get('late_flag'), str): out[('flag', p['late_flag'])] = p.get('late_after_s')
    return out

def free_ways(m):
    """(medal, kind, name) of the "do not" medals that a way through the mission gives for nothing: every stage where the
    thing can happen can be gone round (a branch, another approach, the other side).  Such a medal also asks for the
    objective it speaks of: { all: [ objective_done, not ... ] }.  A count of the killed is true on every way."""
    stages = {s['id']: s for s in m.get('stages', [])}; talk = json.dumps(m.get('dialogue', []))
    def passes(avoid):
        seen, todo = set(), [m.get('start_stage')]
        while todo:
            x = todo.pop()
            if x == 'pass': return True
            if x in avoid or x in seen or x not in stages: continue
            n = stages[x].get('next'); seen.add(x); todo += [n] if isinstance(n, str) else [b.get('goto') for b in n or []]
        return False
    for x in m.get('medals') or []:
        c = x.get('check') or {}
        for what, name in sorted(set(tested(c))) if c.get('type') == 'not' else []:
            q = json.dumps(name)
            if what == 'objective' or q in talk or str(name).endswith('.half_seen') or re.search(r'"(?:count_kills_in|kill_counter)": ' + re.escape(q), json.dumps(m)): continue
            if passes({i for i, s in stages.items() if q in json.dumps(s)}): yield x.get('id'), what, name

def named(p, src):
    """names given under a parameter ending in _flag or _counter, at any depth, whose word the code reads at all (press.lost_flag, sparks.lost_flag, lead_flag.flag)"""
    for k, v in p.items() if isinstance(p, dict) else ():
        if isinstance(v, dict): yield from named(v, src); v = v.get('flag') or v.get('counter')
        if isinstance(v, str) and re.search('flag$|counter$|^count_|_in$', k) and (("'%s'" % k) in src or ('.' + k) in src): yield v

def is_there(m, t):
    """something the mission spawns answers to this target (mission.js findSpawned, inGroup)"""
    ids = [t, t[4:]] if t.startswith('obj_') else [t]
    return any(g in (a.get('id'), a.get('npc'), '%ss' % a.get('model')) or str(a.get('id')).startswith(g + '_') for a in actions(m) if a['do'].startswith('spawn') for g in ids)

# fail rules that can never come true: nothing in the game sets what they ask.  The player is only spared a loss, no goal hangs on them; to be decided after
# the APK (the thing itself built, or the rule taken out).  A new one fails here, and so does an entry that is no longer so.
NEVER = {('ch07_prep_gate_servant', 'ring_out'), ('ch08_the_elephant_king', 'child_hurt'),
         ('ch08_word_from_anga', 'lost_race'), ('ch12_deed_herds_of_matsya', 'trampled'), ('ch12_prep_chariot_wheels', 'wheel_off'),
         ('ch17_the_last_chariot', 'caught'), ('ch18_the_forest_fire', 'called_out'),
         ('ch04_the_cart_for_baka', 'child'), ('ch17_water_for_karna', 'cart_rough'), ('side_act_wrestling_bout', 'weapon')}

def faults():
    """sentences about medals and outcomes that test something nothing sets"""
    reads, tallies = mission_params(), tally_params()
    src = ''.join(open(f, encoding='utf-8').read() for f in glob.glob(os.path.join(SRC, '**', '*.js'), recursive=True))
    ms = []
    for f in sorted(glob.glob(os.path.join(REPO, 'game', 'missions', '*.json'))):
        try: m = json.load(open(f, encoding='utf-8'))
        except Exception: continue
        if isinstance(m, dict) and 'id' in m: ms.append(m)
    flags = set(re.findall(r"(?:flags\.set|setFlag)\('([^'$]+)'", src)); per = {}
    for m in ms:
        live, dead = param_names(m, reads, tallies); acts = list(actions(m))
        per[m['id']] = (live, dead, {a.get('counter') for a in acts if a['do'] == 'add_counter'}, {a.get('timer') for a in acts if a['do'] == 'start_timer'})
        flags |= {a.get('flag') for a in acts if a['do'] == 'set_flag'} | {n for n, k in live.items() if k != 'counter'} | set(rewards(m)) | {'unlocked.mission.%s' % a.get('mission') for a in acts if a['do'] == 'unlock_mission'}
    out = []; n = 0
    for m in ms:
        live, dead, counters, timers = per[m['id']]; clock = times(m)
        for s in m.get('stages', []):
            for o in s.get('objectives', []):
                p = o.get('params') or {}
                for k, needs in (('late_flag', 'late_after_s'), ('shortcut_flag', 'shortcut')):
                    if k in p and not p.get(needs): out.append((m['id'], 'objective', o.get('id'), 'param', k, "%s: the objective '%s' has %s but no %s, so nothing sets it" % (m['id'], o.get('id'), k, needs)))
        for mid, what, name in free_ways(m): out.append((m['id'], 'medal', mid, 'free', name, "%s: the medal '%s' is given for nothing on a way that never meets the %s %s (ask for its objective_done too)" % (m['id'], mid, what, name)))
        for x in m.get('medals') or []:
            asked = [clock[t[:2]] for t in tested(x.get('check')) if clock.get(t[:2])]
            for say in (said_seconds((x.get('text') or {}).get('en', '')), said_seconds_hi((x.get('text') or {}).get('hi', ''))):
                if say and asked and say not in asked: out.append((m['id'], 'medal', x.get('id'), 'time', '', "%s: the medal '%s' says %g seconds, but its clock runs %s" % (m['id'], x.get('id'), say, ' / '.join('%g' % a for a in asked))))
        objectives = {o.get('id') for s in m.get('stages', []) for o in s.get('objectives', [])}
        for kind, list_, key in (('medal', m.get('medals'), 'check'), ('outcome', m.get('outcomes'), 'when')):
            for x in list_ or []:
                n += 1
                for what, name in sorted(set(tested(x.get(key)))):
                    ok = name in flags if what == 'flag' else name in counters or live.get(name, 'flag') != 'flag' if what == 'counter' else name in timers if what == 'timer' else name in objectives
                    if not ok: out.append((m['id'], kind, x.get('id'), what, name, "%s: the %s '%s' tests the %s %s, but nothing in the game sets it (%s)" % (m['id'], kind, x.get('id'), what, name, dead.get(name, 'no action and no objective names it'))))
    dead = {}
    for m in ms:
        live, _, counters, timers = per[m['id']]; read = {x for s in m.get('stages', []) for o in s.get('objectives', []) for x in named(o.get('params') or {}, src)}
        for f in (m.get('global_fail') or []) + [f for s in m.get('stages', []) for f in s.get('fail') or []]:
            n += 1
            for what, name in tested(f.get('when')):
                if what == 'flag' and name not in flags | read or what == 'counter' and name not in counters | read and live.get(name, 'flag') == 'flag': dead[(m['id'], f.get('id'))] = (what, name)
        # a thing to be fetched that nobody put there, with no place named: its mark lies at his own feet, and the medal for it is given for nothing
        asked = {name for x in m.get('medals') or [] for what, name in tested(x.get('check')) if what == 'objective'}
        for s in m.get('stages', []):
            for o in s.get('objectives', []):
                p = o.get('params') or {}; t = o.get('target')
                if o.get('type') == 'collect' and o.get('id') in asked and isinstance(t, str) and not is_there(m, t) and not o.get('location') and not any(p.get(k) for k in ('from', 'search', 'herd_from', 'trail_to', 'observe', 'apart_at', 'apart_from')):
                    out.append((m['id'], 'objective', o['id'], 'nowhere', t, "%s: a medal asks for '%s', but '%s' is nowhere in the mission and has no place" % (m['id'], o['id'], t)))
    for k, (what, name) in sorted(dead.items()):
        if k not in NEVER: out.append((k[0], 'fail', k[1], what, name, "%s: the fail rule '%s' waits for the %s %s, but nothing in the game sets it" % (k[0], k[1], what, name)))
    for k in sorted(NEVER - set(dead)): out.append((k[0], 'fail', k[1], 'listed', '', "%s: the fail rule '%s' can come true now (or is gone): take it off the list NEVER" % k))
    return n, out

if __name__ == '__main__':
    n, bad = faults()
    for b in bad: print('FAIL  ' + b[-1])
    print('%s: %d medals, outcomes and fail rules looked at, %d faults' % ('FAILED' if bad else 'PASSED', n, len(bad)))
    sys.exit(1 if bad else 0)
