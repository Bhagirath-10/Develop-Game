#!/usr/bin/env python3
"""The endings, proved by playing (docs/design/28-endings.md part 7): plain Python, no browser, under a minute.

It reads every mission of the main line, game/world/threads.json (what each answer weighs) and game/world/endings.json (the doors),
walks the whole story on both sides of the war as thirteen kinds of invented players, and asks: which endings do they earn?

It fails when
 1 an answer of the main story has no line in threads.json, or a line names what does not exist;
 2 a door cannot be reached on one of the sides, by a player who looks for it;
 3 a door takes more than half of its hero's plays, or every play of "always the first answer";
 4 the last question of the story can open or shut a door;
 5 one answer gives more than 6 points, the streets alone move a thread by more than 4, or ONE CHOICE ALONE decides: for every door
   there must be a play in which it stands open whatever any single answer had been, and nobody gets in by one answer from nothing;
 6 a player has no ending at the end (all doors on; and, today's state, the old rule of the caravan has no case left open);
 7 a player who is wild in the streets and good in the story is left with a dark door alone;
 8 a door has no last words, title, hint, afterwards, picture or chapter to go back to, in English and Hindi;
 9 a door is switched ON and its last mission is missing, does not wait for its flag, or does not end with the hero's flag.
What depends on packages not built yet (signs, the dark door named at two songs) is printed, and fails only with --strict.

  python3 tests/check_endings.py [--strict] [--plays 200] [--json FILE N]     (N plays for preview/test_doors.mjs)
"""
import json, os, random, re, sys, time
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def load(p): return json.load(open(os.path.join(REPO, p), encoding='utf-8'))
MD = os.path.join(REPO, 'game', 'missions')
MISSIONS = {m['id']: m for m in (load('game/missions/' + f) for f in sorted(os.listdir(MD)) if f.endswith('.json'))}
POINTS = load('game/world/threads.json'); E = load('game/world/endings.json')
THREADS = ['mercy', 'word', 'gold', 'home', 'banner']; FRIENDS = ['kshema', 'nila', 'ashu', 'three']
HEROES = ['p_sainik', 'p_bhanu', 'p_vasanti']; DOORS = E['doors']; CHAIN = ('story', 'deed', 'prep'); NEAR = 1e-9
CARAVAN = 'ch18_the_caravan_from_dwaraka'
STRICT = '--strict' in sys.argv
def arg(name, d): return int(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else d
fails = []; todo = []
def check(ok, msg):
    if not ok: fails.append(msg)
    return ok
def later(ok, msg):
    if not ok: (fails if STRICT else todo).append(msg)

# ---------------------------------------------------------------- the rule (the same as threads.js and doors.js, line by line)
def clamp(v, a, b): return max(a, min(b, v))
def tally(T, answers):
    out = {h: {k: [0, 0, 0] for k in THREADS} for h in HEROES}; fr = dict.fromkeys(FRIENDS, 0)
    for (m, c), a in answers.items():
        e = T.get((m, c))
        if not e or a not in e['a']: continue
        p = e['a'][a]; H = out[e['h']]
        for k, (up, down) in e['m'].items(): x = H[k]; x[0] += p.get(k, 0); x[1] += up; x[2] += down
        for k in FRIENDS: fr[k] += p.get(k, 0)
    return out, fr
def share(x): return 10 * x[0] / max(E['floor'], x[1]) if x[0] >= 0 else 10 * x[0] / max(E['floor'], x[2])
def street(deeds, thread):
    v = 0
    for r in E['streets']:
        if r['thread'] != thread: continue
        s = 0
        for k, each in r['deeds'].items(): s += each * deeds.get(k, 0)
        v += max(r['cap'], s) if r['cap'] < 0 else min(r['cap'], s)
    return v
def values(T, answers, deeds, fame): return valued(tally(T, answers), deeds, fame)
class Flips:
    """the same play with one answer changed (quick: only that answer is counted anew)"""
    def __init__(self, T, answers, deeds, fame): self.T, self.a, self.d, self.f = T, answers, deeds, fame; self.t = tally(T, answers)
    def doors(self, q, a):
        t, fr = self.t; e = self.T[q]; old, new = e['a'][self.a[q]], e['a'][a]; h = e['h']; H = {k: [x[0] + new.get(k, 0) - old.get(k, 0), x[1], x[2]] for k, x in t[h].items()}
        return open_doors(valued(({**t, h: H}, {k: v + new.get(k, 0) - old.get(k, 0) for k, v in fr.items()}), self.d, self.f))
def valued(tallied, deeds, fame):
    t, fr = tallied; out = {}
    for h in HEROES:
        v = out[h] = {'fame': fame}
        for k in THREADS: v[k] = clamp(share(t[h][k]) + street(deeds.get(h, {}), k), -10, 10)
        v.update(fr)
    return out
def term(v, name): return sum(-v.get(k[1:], 0) if k[0] == '-' else v.get(k, 0) for k in name.split('+'))
def holds(line, v):
    if isinstance(line, dict): return all(holds(x, v) for x in line['all']) if 'all' in line else any(holds(x, v) for x in line['any'])
    a, sign, n = term(v, line[0]), line[1], line[2]
    return a >= n - NEAR if sign == '>=' else a <= n + NEAR if sign == '<=' else a > n + NEAR if sign == '>' else a < n - NEAR
def met(d, v): return all(holds(x, v) for x in d.get('all', [])) and (not d.get('any') or any(holds(x, v) for x in d['any']))
def strength(d, v): return sum(term(v, k) for k in d['strength']) / len(d['strength'])
def open_doors(V, named=None, on=lambda d: True):
    dark = any(d.get('dark') and met(d, V[d['hero']]) for d in DOORS); out = {}
    for h in HEROES:
        mine = [d for d in DOORS if d['hero'] == h and on(d)]; v = V[h]
        ok = [d for d in mine if met(d, v) and not (d.get('no_dark') and dark)]
        op = [d for d in mine if d in ok or (not d.get('dark') and d['id'] in (named or {}).get(h, []))]
        shut = [d for d in ok if d.get('shuts')]
        if shut: op = [d for d in op if d in shut or any(d['id'] in s.get('spares', []) for s in shut)]
        if not op: op = [d for d in mine if d.get('else')]
        op = sorted(op, key=lambda d: -round(strength(d, v), 9)); ids = [d['id'] for d in op]
        out[h] = {'met': [d['id'] for d in ok], 'open': ids, 'offered': ids[:3]}
    return out

# ---------------------------------------------------------------- the story: which questions come, in which order
def asks(s): return [(o.get('params') or {}).get('conversation') or o.get('conversation') for o in s['objectives'] if o['type'] == 'choose']
def nexts(s): n = s.get('next'); return [x['goto'] for x in n] if isinstance(n, list) else [n] if n else []
def heroes_of(m):          # whose question it is: the hero played in the stage that asks (threads_data.mjs heroesOf)
    start = m.get('player', {}).get('start_as', ''); start = start if start.startswith('p_') else 'p_sainik'
    by = {s['id']: s for s in m['stages']}; seen = set(); go = [(m.get('start_stage') or m['stages'][0]['id'], start)]; out = {}
    while go:
        i, h = go.pop(); s = by.get(i)
        if not s or i in seen: continue
        seen.add(i)
        for o in s['objectives']: h = (o.get('params') or {}).get('switch_to') or h
        for c in asks(s): out[c] = h
        go += [(n, h) for n in nexts(s)]
    return start, out
T = {}; CH = {}
for mid, convs in POINTS.items():
    if not check(mid in MISSIONS, 'threads.json: there is no mission %s' % mid): continue
    m = MISSIONS[mid]; start, of = heroes_of(m); says = {d['id']: d for d in m['dialogue'] if d.get('choices')}
    for c, answers in convs.items():
        if not check(c in says, 'threads.json: %s has no question %s' % (mid, c)): continue
        ids = [x['id'] for x in says[c]['choices']]
        check(set(ids) == set(answers), 'threads.json: %s %s: the answers are %s, the lines %s' % (mid, c, ids, list(answers)))
        for a, p in answers.items():
            check(set(p) <= set(THREADS + FRIENDS), 'threads.json: %s %s %s: a thread that does not exist' % (mid, c, a))
            check(all(isinstance(x, int) and 0 < abs(x) <= 6 for x in p.values()), 'threads.json: %s %s %s: a number that is no whole number from 1 to 6' % (mid, c, a))
        lim = {}
        for k in THREADS:
            up = max([0] + [p.get(k, 0) for p in answers.values()]); down = max([0] + [-p.get(k, 0) for p in answers.values()])
            if up or down: lim[k] = (up, down)
        T[(mid, c)] = {'h': of.get(c, start), 'a': answers, 'm': lim}
for m in MISSIONS.values():
    if m['kind'] not in CHAIN: continue
    for d in m['dialogue']:
        if d.get('choices'): check(d['id'] in POINTS.get(m['id'], {}), 'threads.json: %s %s has no line (write {} for "none, on purpose")' % (m['id'], d['id']))

def deps(m):
    out = set()
    def walk(r):
        if isinstance(r, list): [walk(x) for x in r]
        elif isinstance(r, dict):
            if r.get('type') == 'flag' and r['flag'].endswith('.done'): out.add(r['flag'][:-5])
            if r.get('type') == 'mission_passed': out.add(r['mission'])
            walk(r.get('of'))
    walk(m['availability'].get('requires')); return [x for x in out if x in MISSIONS]
DEPTH = {}
def depth(i, seen=()):
    if i in DEPTH: return DEPTH[i]
    if i in seen: return 0
    v = max([0] + [depth(x, seen + (i,)) + 1 for x in deps(MISSIONS[i])]); DEPTH[i] = v; return v
for i in MISSIONS: depth(i)
ORDER = sorted((m for m in MISSIONS.values() if m['kind'] in CHAIN and not re.match(r'ch18_end_', m['id'])), key=lambda m: (m['chapter'], DEPTH[m['id']], m['id']))
def side_of(m):
    for r in m['availability'].get('requires') or []:
        if r.get('type') == 'flag' and r.get('flag') == 'dharma.side': return r['equals']
def acts_of(acts):          # what a list of actions changes that matters here: flags, Dharma
    f = [(a['flag'], a.get('value', True)) for a in acts or [] if a.get('do') == 'set_flag']; return f, sum(a.get('amount', 0) for a in acts or [] if a.get('do') == 'add_dharma')
def rule(c):          # a condition as a function of the play p
    t = c['type']; of = [rule(x) for x in c.get('of') or []]
    if t == 'flag': k = c['flag']; return (lambda p, v=c['equals']: p.flags.get(k) == v) if 'equals' in c else (lambda p: bool(p.flags.get(k)))
    if t == 'mission_passed': return lambda p, i=c['mission']: i in p.passed
    if t == 'not': return lambda p: not all(f(p) for f in of)
    if t == 'all': return lambda p: all(f(p) for f in of)
    if t == 'any': return lambda p: any(f(p) for f in of)
    if t == 'approach_is': return lambda p, a=c['approach']: p.flags.get('approach') == a
    if t == 'dharma_at_least': return lambda p, n=c['value']: p.dharma >= n
    if t == 'dharma_at_most': return lambda p, n=c['value']: p.dharma <= n
    if t == 'chapter_at_least': return lambda p, n=c['value']: p.ch >= n
    if t == 'nishka_at_least': return lambda p: p.r.random() < 0.85
    return lambda p: p.r.random() < 0.65          # skill, counters, a goal reached or not
class Told:
    """a mission as the walker needs it"""
    def __init__(self, m):
        self.id, self.kind, self.ch, self.side = m['id'], m['kind'], m['chapter'], side_of(m); self.need = [rule(r) for r in m['availability'].get('requires') or []]
        says = {d['id']: d for d in m['dialogue'] if d.get('choices')}
        self.says = {c: [(x['id'], rule(x['requires']) if x.get('requires') else None, acts_of(x.get('effects'))) for x in d['choices']] for c, d in says.items()}
        S = {s['id']: s for s in m['stages']}
        def next_of(s): n = s.get('next'); return n if isinstance(n, list) else [{'goto': n}] if n else []
        plain = {i: next_of(s)[0]['goto'] for i, s in S.items() if len(next_of(s)) == 1 and not asks(s) and not acts_of(s.get('on_enter'))[0] and not acts_of(s.get('on_exit'))[0]}
        def skip(i):          # the stages in which nothing is asked or noted are left out
            n = 0
            while i in plain and n < 99: i = plain[i]; n += 1
            return i
        self.start = skip(m.get('start_stage') or m['stages'][0]['id'])
        self.flow = {i: (acts_of(s.get('on_enter'))[0], [c for c in asks(s) if c in says], acts_of(s.get('on_exit'))[0], [(rule(x['if']) if 'if' in x else None, skip(x['goto'])) for x in next_of(s)]) for i, s in S.items() if i not in plain}
        self.loose = [c for c in says if c in POINTS.get(m['id'], {}) and not any(c in asks(s) for s in m['stages'])]          # asked in passing, not by a goal
        r = m.get('rewards') or {}; self.gain = (list((r.get('flags') or {}).items()) + [(m['id'] + '.done', True)], r.get('dharma') or 0)
        self.ends = [(rule(o['when']) if o.get('when') else None, acts_of(o.get('actions'))) for o in m.get('outcomes') or []]
        ap = m.get('approaches') or []; self.ways = [a['id'] if isinstance(a, dict) else a for a in ap] if not any(c.endswith(('post', 'approach', 'plan')) for c in says) else []
TOLD = [Told(m) for m in ORDER]; EVENTS = [Told(MISSIONS[i]) for i in POINTS if i in MISSIONS and MISSIONS[i]['kind'] == 'random_event']

class Play:
    """One run through the whole main story.  pick(entry of T, [answers he may give]) is the player."""
    def __init__(self, rnd, side, pick, snaps=()):
        self.snaps = {}
        self.r, self.side, self.pick = rnd, side, pick; self.flags = {'prologue.done': True, 'ch02_race_for_anga.place': rnd.choice((1, 2))}; self.passed = set(); self.dharma = 0; self.ch = 1; self.answers = {}; self.early = {}; self.can = {}
        left = [m for m in TOLD if m.side in (None, side)]; events = [e for e in EVENTS if rnd.random() < 0.35]
        while left:
            m = next((m for m in left if self.open(m)), None)
            if not m: break
            # a second preparation of a deed that is open already is left out by every other player
            if m.kind == 'prep' and any(x.kind != 'prep' and self.open(x) for x in left[:8]) and rnd.random() < 0.5: left.remove(m); continue
            self.ch = m.ch; self.mission(m); left.remove(m)
            for e in [e for e in events if self.open(e)]: events.remove(e); self.mission(e)
            if self.flags.get('ch%02d.done' % m.ch) and m.ch not in self.early:
                self.early[m.ch] = len(self.answers)
                if m.ch in snaps: self.snaps[m.ch] = {'answers': len(self.answers), 'flags': dict(self.flags), 'passed': sorted(self.passed)}          # as a save at the start of the next chapter
        self.done = CARAVAN in self.passed
    def open(self, m): return all(f(self) for f in m.need)
    def acts(self, a):
        for k, v in a[0]: self.flags[k] = v
        if a[1]: self.dharma = clamp(self.dharma + a[1], -100, 100)
    def ask(self, m, c):
        q = (m.id, c)
        if q in self.answers: return
        can = [x for x in m.says[c] if not x[1] or x[1](self)] or m.says[c][:1]; ids = [x[0] for x in can]
        a = self.side if q == ('ch10_the_road_to_exile', 'c_choice') else self.pick(T.get(q), ids)
        self.answers[q] = a; self.can[q] = ids; self.acts(can[ids.index(a)][2])
    def mission(self, m):
        if m.ways: self.flags['approach'] = self.r.choice(m.ways)
        s = m.start; n = 0
        while s in m.flow and n < 60:
            n += 1; enter, q, leave, go = m.flow[s]
            for k, v in enter: self.flags[k] = v
            for c in q: self.ask(m, c)
            for k, v in leave: self.flags[k] = v
            s = next((i for f, i in go if not f or f(self)), None)
        for c in m.loose:
            if not c.startswith('c_k_' if self.side == 'pandava' else 'c_p_'): self.ask(m, c)
        self.acts(m.gain)
        for f, a in m.ends:
            if not f or f(self): self.acts(a); break
        self.passed.add(m.id)

# ---------------------------------------------------------------- the players
def by(weights, loose=0.0):
    """picks what suits him; `loose`: how often he answers by the mood of the moment"""
    def make(r):
        def pick(e, ids):
            if not e or r.random() < loose: return r.choice(ids)
            s = [sum(w * e['a'].get(a, {}).get(k, 0) for k, w in weights.items()) for a in ids]; b = max(s); return r.choice([a for a, x in zip(ids, s) if x == b])
        return pick
    return make
chance = lambda r: lambda e, ids: r.choice(ids)
first = lambda r: lambda e, ids: ids[0]
last = lambda r: lambda e, ids: ids[-1]
QUIET = dict(kill=(0, 1), theft=(0, 2), alms=(0, 6), kind=(0, 6), side=(1, 7)); WILD = dict(kill=(8, 40), theft=(4, 14), horse=(1, 5), witness=(1, 5), side=(0, 3))
KINDS = [          # name, weight in the mix, how he answers, his streets
    ('answers by chance', 14, chance, QUIET), ('always the first answer', 10, first, QUIET),
    ('the kindest answer', 10, by({'mercy': 3, 'home': 2, 'word': 1}, 0.05), dict(alms=(4, 15), kind=(4, 15), side=(3, 12))),
    ('mostly kind', 20, by({'mercy': 3, 'home': 2, 'word': 1}, 0.35), QUIET),
    ('mostly hard', 9, by({'mercy': -3, 'home': -2, 'gold': 1, 'word': -1}, 0.35), dict(kill=(0, 8), theft=(0, 6), side=(0, 4))),
    ('cruel', 4, by({'mercy': -3, 'home': -2, 'word': -1}, 0.05), WILD),
    ('greedy, not cruel', 7, by({'gold': 3, 'mercy': 0.5}, 0.15), dict(theft=(2, 12), horse=(0, 3), side=(0, 5))),
    ('gives all away', 4, by({'gold': -3, 'home': 1.5}, 0.15), dict(alms=(8, 25), kind=(4, 15), side=(3, 12))),
    ('loyal soldier', 6, by({'banner': 3, 'word': 0.5, 'mercy': 0.3}, 0.15), QUIET),
    ('keeps his word', 4, by({'word': 3, 'mercy': 0.4}, 0.15), QUIET),
    ('liar with a soft heart', 3, by({'word': -3, 'mercy': 1.5}, 0.15), QUIET),
    ('home first', 4, by({'home': 3, 'mercy': 0.4}, 0.15), dict(alms=(2, 12), side=(4, 12))),
    ('soft and half loyal', 5, by({'mercy': 1.2, 'banner': 1.4}, 0.4), QUIET),
]
def streets(r, S):
    out = {}
    for h in HEROES:
        k = 1 if h == 'p_sainik' else 0.3          # most of the free play is the Sainik's
        out[h] = {d: int(round(r.randint(a, b) * k)) for d, (a, b) in S.items()}
    return out
def fame(r): return round(10 * r.betavariate(2, 2.6), 3)
SIDES = ('pandava', 'kaurava'); SEEK = 40

def main():
    t0 = time.time(); plays = arg('--plays', 200)
    if '--json' in sys.argv:          # the same plays for the JavaScript rule (preview/test_doors.mjs)
        i = sys.argv.index('--json'); out = []; n = int(sys.argv[i + 2])
        for j in range(n):
            r = random.Random(9000 + j); k = KINDS[j % len(KINDS)]; p = Play(r, SIDES[j % 2], k[2](r), (4, 11, 17)); d = streets(r, k[3]); f = fame(r); V = values(T, p.answers, d, f)
            named = {h: r.sample([x['id'] for x in DOORS if x['hero'] == h], 1) for h in HEROES} if j % 5 == 4 else {}
            out.append({'kind': k[0], 'side': p.side, 'answers': [[m, c, a] for (m, c), a in p.answers.items()], 'snaps': p.snaps, 'deeds': d, 'fame': f, 'named': named, 'values': V, 'doors': open_doors(V, named), 'flags': p.flags, 'passed': sorted(p.passed)})
        json.dump(out, open(sys.argv[i + 1], 'w')); print('%d plays written' % n); return 0

    # ------------------------------------------------ the doors themselves
    ids = [d['id'] for d in DOORS]; check(len(set(ids)) == len(ids), 'endings.json: two doors with one name')
    for h in HEROES: check(sum(1 for d in DOORS if d['hero'] == h and d.get('else')) == 1, 'endings.json: %s needs exactly one door for "nothing else is open"' % h)
    for d in DOORS:
        for f in ('title', 'words', 'after', 'hint'): check(all((d.get(f) or {}).get(l) for l in ('en', 'hi')), '%s: no %s in English and Hindi' % (d['id'], f))
        check(re.search('[ऀ-ॿ]', json.dumps(d['hint'], ensure_ascii=False)) is not None, '%s: the Hindi is not Hindi' % d['id'])
        check(d.get('picture'), '%s: no picture' % d['id']); check(isinstance(d.get('back'), int) and 1 <= d['back'] <= 17, '%s: no chapter to go back to' % d['id'])
        for s in d.get('spares', []): check(s in ids, '%s spares %s, which does not exist' % (d['id'], s))
        for s in d.get('signs', []): check(s['mission'] in MISSIONS and any(x['id'] == s['stage'] for x in MISSIONS[s['mission']]['stages']), '%s: a sign in %s %s, which does not exist' % (d['id'], s['mission'], s['stage']))
        if d.get('on'):
            m = MISSIONS.get(d['mission']); H = E['heroes'][d['hero']]
            if check(m, '%s is switched on, and its last mission %s is not there' % (d['id'], d['mission'])):
                req = json.dumps(m['availability'].get('requires')); check('door.' + d['id'] in req, '%s: its mission does not wait for the flag door.%s' % (d['id'], d['id']))
                s = json.dumps([m.get('outcomes'), m.get('rewards')]); check(H['flag'] in s and '"%s"' % d['id'] in s, '%s: its mission does not end with %s = %s' % (d['id'], H['flag'], d['id']))
        else: check(d['mission'] not in MISSIONS or True, '')
    for k in THREADS + FRIENDS:
        n = {(s['mission'], s['stage']) for d in DOORS for s in d.get('signs', []) if s['thread'] == k}
        if any(k in json.dumps([d.get('all'), d.get('any')]) for d in DOORS): later(len(n) >= 3, 'the thread "%s" is named by people %d times (3 wanted; packages E4, E5)' % (k, len(n)))
    for k in THREADS:
        for sign in (1, -1):
            top = sum(abs(r['cap']) for r in E['streets'] if r['thread'] == k and r['cap'] * sign > 0); check(top <= 4, 'the streets alone move "%s" by %s' % (k, top))
    ends = MISSIONS[CARAVAN]['outcomes']; check(any(not o.get('when') for o in ends), 'the caravan: no ending when none of its rules holds (today\'s four endings)')

    # ------------------------------------------------ the mix
    # share[side][kind][hero][door]: each play counts once, shared by the doors it is offered
    tab = {}; none = 0; total = {}; asked = {h: [0, 0] for h in HEROES}; weigh = {}; dark13 = [0, 0]; edge = {h: [0, 0] for h in HEROES}; lastq = [k for k in T if k[0] == CARAVAN]
    base = {}
    for si, side in enumerate(SIDES):
        for ki, (name, w, how, S) in enumerate(KINDS):
            row = {i: 0.0 for i in ids}
            for j in range(plays):
                r = random.Random('%d/%d/%d' % (si, ki, j)); p = Play(r, side, how(r)); check(p.done, 'the story does not come to its end (%s, %s)' % (side, name)) if j == 0 else None
                d = streets(r, S); f = fame(r); V = values(T, p.answers, d, f); O = open_doors(V)
                for h in HEROES:
                    o = O[h]['offered']; asked[h][0] += len(o) > 1; asked[h][1] += 1
                    if not o: none += 1
                    for x in o: row[x] += 1 / len(o)
                if j % 10 == 0:
                    # the last question: any other answer in the last mission leaves the doors as they are
                    for q in lastq:
                        for a in T[q]['a']:
                            if q in p.answers and open_doors(values(T, {**p.answers, q: a}, d, f)) != O: check(False, 'the last question %s %s changes the doors' % q)
                    cut = p.early.get(13)
                    if cut:
                        e13 = open_doors(values(T, dict(list(p.answers.items())[:cut]), d, f))
                        for h in HEROES:
                            for x in O[h]['open']:
                                if next(q for q in DOORS if q['id'] == x).get('dark'): dark13[1] += 1; dark13[0] += x in e13[h]['open']
                if j % 40 == 0:          # how close to the edge: one answer changed, everything else as it was
                    hit = dict.fromkeys(HEROES, False); F = Flips(T, p.answers, d, f)
                    for q, a0 in p.answers.items():
                        if q not in T: continue
                        for a in p.can[q]:
                            if a == a0: continue
                            O2 = F.doors(q, a); h = T[q]['h']
                            if O[h]['open'][0] not in O2[h]['open']: hit[h] = True; weigh[q] = weigh.get(q, 0) + 1
                    for h in HEROES: edge[h][0] += hit[h]; edge[h][1] += 1
            tab[(side, name)] = {k: 100 * v / plays for k, v in row.items()}
        W = sum(k[1] for k in KINDS); total[side] = {i: sum(k[1] * tab[(side, k[0])][i] for k in KINDS) / W for i in ids}
    check(none == 0, '%d plays end without an ending' % none)
    for side in SIDES:
        for i in ids:
            check(total[side][i] <= 50, '%s takes %.0f %% of the plays (%s): more than half' % (i, total[side][i], side))
            check(total[side][i] > 0.3, '%s takes only %.1f %% of the plays (%s)' % (i, total[side][i], side))
            check(tab[(side, 'always the first answer')][i] < 100, '%s is the end of everybody who always taps the first answer (%s)' % (i, side))

    # ------------------------------------------------ the searching player: every door, both sides; and no single answer decides
    def wish(d, r):
        w = {}
        def look(x, k=1.0):
            if isinstance(x, dict): [look(y, k) for y in (x.get('all') or x.get('any'))]
            else:
                for t in x[0].split('+'): w[t] = w.get(t, 0) + k * (1 if x[1][0] == '>' else -1)
        for x in d.get('all', []): look(x)
        if d.get('any'): look(r.choice(d['any']), 0.7)          # one of the ways in
        if not d.get('dark'): w['mercy'] = w.get('mercy', 0) + 0.3; w['gold'] = w.get('gold', 0) - 0.3; w['word'] = w.get('word', 0) + 0.3          # and round the dark doors, which shut the others
        return w
    found = {}; dark = {d['id'] for d in DOORS if d.get('dark')}; plain = {d['id'] for d in DOORS if d.get('else')}          # (plain: the end of everybody who opened nothing)
    for side in SIDES:
        for d in DOORS:
            n = 0; sure = None; h = d['hero']
            for j in range(SEEK):
                r = random.Random('%s/%s/%d' % (side, d['id'], j)); w = {k: v * r.uniform(0.5, 1.5) for k, v in wish(d, r).items()}
                p = Play(r, side, by(w, 0.0 if j < 10 else 0.15)(r)); f = {'dogroad': 3.0}.get(d['id'], 6.0); st = {}
                O = open_doors(values(T, p.answers, st, f))
                if d['id'] not in O[h]['offered']: continue
                n += 1
                if sure is None or sure is False:          # is there a play in which no single answer could have shut it?
                    sure = True; F = Flips(T, p.answers, st, f)
                    for q in p.answers:
                        if q in T and any(d['id'] not in F.doors(q, a)[h]['open'] for a in p.can[q] if a != p.answers[q]): sure = False; break
            found[(side, d['id'])] = n
            check(n > 0, '%s cannot be reached on the %s side' % (d['id'], side))
            if n: check(sure, '%s (%s): in every play that reaches it one single answer could have shut it' % (d['id'], side))
        # from nothing: a player whose every answer weighs nothing (or as little as can be) gets into no door by one answer more
        r = random.Random(side); small = lambda e, ids: min(ids, key=lambda a: sum(abs(x) for x in e['a'][a].values())) if e else ids[0]
        p = Play(r, side, small); O = open_doors(values(T, p.answers, {}, 3.5)); F = Flips(T, p.answers, {}, 3.5)
        for q in p.answers:
            if q not in T: continue
            for a in p.can[q]:
                O2 = F.doors(q, a); new = [i for h in HEROES for i in O2[h]['met'] if i not in O[h]['met'] and i not in plain]
                check(not new, '%s %s: this one answer (%s) opens %s for a player who took no side in anything' % (*q, a, new))
    # wild in the streets and good in the story, and the reverse
    for side in SIDES:
        for j in range(20):
            r = random.Random('wild%d' % j); p = Play(r, side, by({'mercy': 3, 'home': 2, 'word': 1, 'gold': -1}, 0.1)(r)); O = open_doors(values(T, p.answers, streets(r, WILD), fame(r)))
            for h in HEROES: check(not set(O[h]['open']) <= dark, 'wild in the streets, good in the story (%s): only dark doors for %s' % (side, h))
            r = random.Random('meek%d' % j); p = Play(r, side, by({'mercy': -3, 'home': -2, 'word': -1}, 0.0)(r)); O = open_doors(values(T, p.answers, dict.fromkeys(HEROES, {'alms': 99, 'kind': 99, 'side': 99}), fame(r)))
            check(set(O['p_sainik']['open']) <= dark, 'good in the streets and cruel in the whole story (%s): the Sainik still gets a bright end' % side)
    later(all((MISSIONS.get(m) for m in ('ch10_song_at_the_river', 'ch13_song_before_the_war', 'ch17_song_at_dawn'))), 'no song names the dark doors yet (package E5)')

    # ------------------------------------------------ what it found
    print('Share of plays that reach each ending, in % of that hero\'s plays (all doors on; an offered door counts by its share)')
    print('%-26s' % 'player (weight)' + ''.join('%8s' % i[:7] for i in ids))
    def show(n, row): print('%-26s' % n + ''.join('%8s' % ('·' if v == 0 else '<1' if v < 0.95 else '%.0f' % v) for v in (row[i] for i in ids)))
    for k in KINDS: show('%s (%d)' % (k[0], k[1]), {i: (tab[('pandava', k[0])][i] + tab[('kaurava', k[0])][i]) / 2 for i in ids})
    for side in SIDES: show('ALL, %s side' % side.capitalize(), total[side])
    show('reached by searchers P', {i: found[('pandava', i)] * 100 / SEEK for i in ids}); show('reached by searchers K', {i: found[('kaurava', i)] * 100 / SEEK for i in ids})
    print('\nA real last question (two or three doors): ' + ', '.join('%s %.0f %%' % (h[2:], 100 * a / b) for h, (a, b) in asked.items()))
    print('Plays in which one single answer, changed alone, would have shut the strongest door: ' + ', '.join('%s %.0f %%' % (h[2:], 100 * a / max(1, b)) for h, (a, b) in edge.items()))
    if dark13[1]: print('Dark doors open at the end that stood open after chapter 13 already (so the songs can warn): %.0f %%' % (100 * dark13[0] / dark13[1]))
    print('The ten answers that weigh most (how often they alone turned a play):')
    for q, n in sorted(weigh.items(), key=lambda x: -x[1])[:10]: print('   %3d  %s %s' % (n, *q))
    on = [d['id'] for d in DOORS if d.get('on')]; print('\nSwitched on: %s' % (', '.join(on) or 'none (the game ends as before, with the four endings of the caravan)'))
    for x in dict.fromkeys(todo): print('still to do: ' + x)
    for x in dict.fromkeys(fails): print('FAIL ' + x)
    print('%s  (%d questions, %d doors, %d plays, %.0f s)' % ('FAILED' if fails else 'OK', len(T), len(DOORS), 2 * len(KINDS) * plays, time.time() - t0)); return 1 if fails else 0
if __name__ == "__main__": sys.exit(main())
