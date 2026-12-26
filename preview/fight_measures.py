#!/usr/bin/env python3
# Every fight of the main story and what the balance player did in it (test_combat.mjs, COMBAT_PART=balance).  Reads the logs of the
# runs and keeps what the table already says, for the logs do not live long.
#      python3 preview/fight_measures.py [folder of logs ...]  >  writes docs/design/24-fight-measures.md, prints the count
# A measure counts when it was made with the middling player (HUMAN in test_combat.mjs) and the stage has not changed since.
import glob, hashlib, json, os, re, statistics, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DOC = os.path.join(ROOT, 'docs/design/24-fight-measures.md'); DIRS = sys.argv[1:] or ['/tmp/gh', '/tmp/local']
def git(*a):
    r = subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True); return r.stdout if r.returncode == 0 else ''
WORDS = {'en', 'hi', 'key', 'hud', 'text', 'reason', 'show_hint', 'next', 'checkpoint'}
def bare(o): return {k: bare(v) for k, v in o.items() if k not in WORDS} if isinstance(o, dict) else [bare(v) for v in o if not (isinstance(v, dict) and re.match('show_hint|play_|set_time|set_weather', str(v.get('do'))))] if isinstance(o, list) else o
def print_of(st): return hashlib.sha1(json.dumps(bare(st), sort_keys=True).encode()).hexdigest()[:8]
def fight_of(st):          # (kind, men, optional) of the goal the balance player plays, else None
    O = st.get('objectives', []); P = lambda o: o.get('params') or {}
    for o in O:
        if o['type'] == 'defeat' and (o.get('count') or 1) > 1: return ('men', o['count'], bool(o.get('optional')))
    for o in O:
        if o['type'] == 'drive_chariot' and P(o).get('seconds'): return ('drive', P(o).get('band') or 0, False)
    for o in O:
        if o['type'] == 'defeat': return ('chase' if P(o).get('must_catch') else 'duel', 1, bool(o.get('optional')))          # (one man to be caught: the balance player goes only for who fights him)
    for o in O:
        if o['type'] in ('defend', 'survive'): return ('hold', 0, bool(o.get('optional')))
NOW = {}
for f in sorted(glob.glob(ROOT + '/game/missions/*.json')):
    m = json.load(open(f, encoding='utf-8'))
    if m.get('kind') not in ('story', 'prep', 'deed'): continue
    for st in m['stages']:
        k = fight_of(st)
        if k: NOW[f"{m['id']}/{st['id']}"] = (m['chapter'], *k, print_of(st))
def goal(ch, st): return (70, 85) if ch <= 3 or st == 'ch09_gates_of_the_rajasuya/brawl' else (50, 70) if ch <= 9 else (30, 55)
OLD = {'1': 'ch01_iron_for_the_smith/ambush', '4': 'ch04_purochanas_mule_car/closed_mouths', '9': 'ch09_gates_of_the_rajasuya/brawl', '12': 'ch12_deed_herds_of_matsya/plain_battle', '14': 'ch14_the_first_morning_p/breach', '15': 'ch15_outside_the_wheel_k/mace', '17': 'ch17_the_blind_kings_road_k/road_bandits'}
SEEN = {}
def at_commit(c, fight):          # (print of the stage, middling player?) at that commit
    if (c, fight) not in SEEN:
        m, st = fight.split('/'); t = git('show', f'{c}:game/missions/{m}.json'); s = [x for x in json.loads(t)['stages'] if x['id'] == st] if t else []
        SEEN[c, fight] = (print_of(s[0]) if s else '?', 'const HUMAN' in git('show', f'{c}:preview/test_combat.mjs'))
    return SEEN[c, fight]
HEAD = '| Fight | Kind | Men | On | Tries | Won | Lowest prana | Median | Seconds | Commit | Log | Stage | When |'
# the commit of a run: the log says it (+ = with changes not yet committed); a run on GitHub has its own commit "Test run: <name>"; else
# the newest of this branch when the page was built (~)
RUNS = {l.split('\t')[1][10:]: l.split('\t')[0][:7] for l in reversed(git('log', '--all', '--since=2026-12-21', '--grep=^Test run: ', '--format=%H%x09%s').splitlines())}
def commit_of(f, name, t):
    c = re.search(r'COMMIT ([0-9a-f]{7,})(\+changes)?', t)
    if c: return c.group(1)[:7] + ('+' if c.group(2) else '')
    if name in RUNS: return RUNS[name]
    b = os.path.dirname(f) + '/build.log'; return git('log', '-1', '--first-parent', f"--before={int(os.path.getmtime(b))}", '--format=%h').strip()[:7] + '~' if os.path.exists(b) else '?'
rows = {}
if os.path.exists(DOC):
    for l in open(DOC, encoding='utf-8'):
        c = [x.strip() for x in l.strip().strip('|').split('|')]
        if len(c) == 13 and re.match(r'ch\d\d_\S+/\S+$', c[0]): rows[c[0], c[3], c[10]] = c
for d in DIRS:
    for f in sorted(glob.glob(d + '/*/*.log')):
        t = open(f, encoding='utf-8', errors='replace').read()
        if re.search(r'^\s*he fell at ', t, re.M): continue          # (BALANCE_FALL: he was made to fall, no measure)
        if ' try 1: {' not in t: continue
        name = os.path.basename(os.path.dirname(f)); com = commit_of(f, name, t); got = {}
        for ch, diff, js in re.findall(r'balance ch(\S+) (easy|normal|hard) try \d+: (\{.*\})', t):
            try:
                j = json.loads(js)          # (won in the first moment without a blow: the goal was over before the player stood there, no measure)
                if j.get('empty') or (j.get('kind') in ('men', 'duel') and not j.get('win') and not j.get('men') and not j.get('who') and j.get('low') == 100): continue          # (the test itself says that this try measured nothing; or nobody ever stood against him)
                if j.get('t', 9) >= 3 or j.get('swings') or j.get('shots'): got.setdefault((OLD.get(ch, ch), diff), []).append(j)
            except ValueError: pass
        for (fight, diff), L in got.items():
            if '/' not in fight: continue
            lows = sorted(r['low'] for r in L); p, human = at_commit(com.strip('+~'), fight); n = NOW.get(fight)
            log = name
            if n and n[1] == 'men' and any(q['win'] and 'felled' not in q for q in L): log = name + '?'          # (counted before the goal itself was asked: a win may have been none)
            rows.pop((fight, diff, name), None); rows[fight, diff, log] = [fight, n[1] if n else '-', str(n[2]) if n else '-', diff, str(len(L)), str(sum(bool(r['win']) for r in L)), ' '.join(map(str, lows)), f'{statistics.median(lows):g}', f"{statistics.median(r['t'] for r in L):g}", com, log, p if human else 'other player', git('log', '-1', '--date=format:%m-%d %H:%M', '--format=%cd', com.strip('+~')).strip() if com != '?' else '']
# (the stage opens with a scene, a walk or things to gather, and his foes come only after it: the robot cannot begin there; the honest play of the mission is what tells of them)
ALONE = {'ch08_the_nishada_king/free_drivers', 'ch08_the_western_march/the_gate_watch', 'ch13_the_mother_at_the_river/the_bank', 'ch14_the_first_morning_k/the_walk', 'ch14_the_idle_chariot/the_field', 'ch15_the_elephant_screen_p/elephant'}
def good(c): return c[0] in NOW and c[11] == NOW[c[0]][4]
def verdict(fight):          # (the newest run counts, and what ran on the same commit: the fight's rules change too, not only its stage)
    if fight in ALONE: return 'not measured: it begins after another goal, only the honest play tells', 0, 0, []
    ch, kind, men, opt, p = NOW[fight]
    if kind == 'chase': return 'a chase, no fight: see the check of the chases', 0, 0, []
    R = [c for (f, d, _), c in rows.items() if f == fight and d == 'normal' and good(c)]
    if R and all(c[10].endswith('?') for c in R): return 'only by the old count', 0, 0, []
    R = [c for c in R if not c[10].endswith('?')]
    if R: new = max(R, key=lambda c: c[12]); R = [c for c in R if c[9] == new[9]]
    if not R: return ('never' if not any(f == fight for f, _, _ in rows) else 'only an older state'), 0, 0, []
    tries, won, lows = sum(int(c[4]) for c in R), sum(int(c[5]) for c in R), sorted(float(x) for c in R for x in c[6].split()); lo, hi = goal(ch, fight); med = statistics.median(lows)
    return ('too hard' if won < 0.8 * tries or med < lo - 10 else 'easier than wanted' if med > hi + 10 else 'in the goal') + ('' if tries >= 10 else f" ({tries} {'try' if tries == 1 else 'tries'})"), tries, won, lows
out = ['# Fights and their measures', '', 'Written by `preview/fight_measures.py` from the logs of the balance runs; do not edit by hand.', '',
       'The balance player is a middling human: he reacts after 0.35 to 0.75 s and lets 3 of 10 blows through. A measure counts for the stage as it is now; only the newest run counts; the older ones stay in the second table.',
       'Wanted, lowest prana on Normal: chapters 1 to 3 70 to 85, 4 to 9 50 to 70, 10 to 18 30 to 55, and 8 of 10 won.\n\nSteps taken so far: break_horse 6 to 4 riders, 12 s between charges; last_stand 4 to 3 riders, 12 s; gap 4 to 3 riders, 12 s; the axes 5 to 4 men, two at a time; the cattle battle (ch11_the_cattle_expedition/battle) one blow and one arrow at a time. The cattle battle is the hardest of all measured (1 of 3 won, lowest 0 0 58): it was won, so it stays as it is until after the first release.', '', '## Where each fight stands', '', '| Fight | Kind | Men | Tries | Won | Lowest | Median | State |', '|---|---|---|---|---|---|---|---|']
S = {}
for f, (ch, kind, men, opt, p) in sorted(NOW.items(), key=lambda x: (x[1][0], x[0])):
    v, tries, won, lows = verdict(f); S[f] = v; out.append(f"| {f} | {kind}{' (optional)' if opt else ''} | {men or '-'} | {tries} | {won} | {format(lows[0], 'g') if lows else '-'} | {format(statistics.median(lows), 'g') if lows else '-'} | {v} |")
out += ['', 'Kind: men = a group to fell; drive = a battle from the chariot; duel = one man; hold = only to stand or outlast.', '', '## Every run', '', HEAD, '|' + '---|' * 13]
out += ['| ' + ' | '.join(map(str, c)) + ' |' for _, c in sorted(rows.items(), key=lambda x: (x[0][0], x[0][1], x[0][2]))]
open(DOC, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
big = [f for f, n in NOW.items() if n[1] in ('men', 'drive')]
print(f"{len(rows)} runs; {len(big)} group fights and drives: {sum(S[f] == 'in the goal' for f in big)} in the goal with ten tries, {sum(S[f] == 'easier than wanted' for f in big)} easier with ten, {sum(S[f].startswith('too hard') for f in big)} too hard, {sum(S[f].endswith(')') and not S[f].startswith('too hard') for f in big)} with fewer tries, {sum(S[f].startswith(('never', 'not')) for f in big)} not measured")
