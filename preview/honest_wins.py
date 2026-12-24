#!/usr/bin/env python3
# Every main-story mission (story, prep, deed) and its last honest win: a play in which the robot walks, rides and fights as a
# player must (test_review1.mjs clock runs, test_side_late.mjs with HONEST=1).  Reads the logs of the test runs and keeps what
# the table already says, for the logs do not live long.
#      python3 preview/honest_wins.py [folder of logs ...]  >  writes docs/design/23-honest-wins.md, prints the count
# A win counts when its commit is from FROM or later and the mission's file has not changed since.
import datetime, glob, hashlib, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DOC = os.path.join(ROOT, 'docs/design/23-honest-wins.md'); FROM = '2026-12-24'
DIRS = sys.argv[1:] or ['/tmp/gh', '/tmp/local']
def git(*a):
    r = subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True); return r.stdout.strip() if r.returncode == 0 else ''

def core(text):          # the mission without its words: a better sentence does not make a win old
    def f(o):
        if isinstance(o, dict): return {k: f(v) for k, v in o.items() if k not in ('en', 'hi')}
        return [f(v) for v in o] if isinstance(o, list) else o
    try: return hashlib.sha1(json.dumps(f(json.loads(text)), sort_keys=True).encode()).hexdigest()[:8]
    except ValueError: return '?'
M = {}
for f in sorted(glob.glob(ROOT + '/game/missions/*.json')):
    m = json.load(open(f, encoding='utf-8'))
    if m.get('kind') in ('story', 'prep', 'deed'): M[m['id']] = {'ch': m['chapter'], 'blob': core(open(f, encoding='utf-8').read())}
# a test run is a snapshot: the branch's commit is the one with the same game and page
def source(c, seen={}):
    if c in seen: return seen[c]
    want = git('rev-parse', c + ':preview', c + ':game'); out = (c[:7] + '*', git('log', '-1', '--format=%cs', c) or '?')
    if want:
        for l in COMMITS:
            h, day = l.split('\t')
            if h not in TREES: TREES[h] = git('rev-parse', h + ':preview', h + ':game')
            if TREES[h] == want: out = (h[:7], day); break
    seen[c] = out; return out
COMMITS = ['\t'.join(l.split('\t', 2)[:2]) for l in git('log', '--all', '--since=2026-12-21', '--format=%H%x09%cs%x09%s').splitlines() if not l.split('\t', 2)[2].startswith('Test run:')]; TREES = {}

PLACES = {l['id'] for l in json.load(open(ROOT + '/game/world/locations.json', encoding='utf-8'))['locations'] if re.search(r'(pandava|kaurava)_camp', json.dumps(l.get('at')))}
CAMP = {i for i in M if M[i]['ch'] >= 13 and PLACES & set(re.findall(r'loc_[a-z0-9_]+', open(f'{ROOT}/game/missions/{i}.json', encoding='utf-8').read()))}
won, lost = {}, {}          # id -> (when, commit, secs, fails, side, blob)
def take(d, i, row):
    if i in M and (i not in d or d[i][0] < row[0]): d[i] = row
if os.path.exists(DOC):
    for l in open(DOC, encoding='utf-8'):
        c = [x.strip() for x in l.strip().strip('|').split('|')]
        if len(c) == 9 and c[1] in M and c[4] != '-': take(won, c[1], (c[3], c[4], c[5], c[6], c[2], c[7]))
def side(i, flags):
    s = re.search(r'dharma\.side=(\w+)', flags or ''); return 'Kaurava' if i.endswith('_k') or (s and s[1] == 'kaurava') else 'Pandava' if i.endswith('_p') or s else '-'
for d in DIRS:
    for f in glob.glob(d + '/**/*.log', recursive=True):
        try: s = open(f, errors='replace').read()
        except OSError: continue
        if 'CLOCK ' not in s and ' (answer ' not in s: continue
        when = datetime.datetime.fromtimestamp(os.path.getmtime(f)).strftime('%Y-%m-%d %H:%M')
        c = re.search(r'git log -1 --format=[^\n]*\n[^\n]*?\b([0-9a-f]{40})\b', s); c = c[1] if c else None
        env = re.search(r'^\s*EXTRA: (.*)', s, re.M); env = env[1] if env else ''; both = re.search(r'REVIEW_SIDE=(\w+)', env); plays = []
        for x in re.finditer(r'CLOCK (\w+): (\w+) (\d+) s.*?fails (\d+)', s): plays.append((x[1], x[2] == 'passed', x[3], x[4], 'dharma.side=' + both[1] if both else ''))
        if 'HONEST=1' in env:
            for x in re.finditer(r'(ok   |FAIL ) *(\w+) \(answer \d+([^)]*)\): (\w+) in', s):
                part = s[x.end():x.end() + 6000]; r = re.search(r'"missionId":"%s".*?"seconds":(\d+)' % x[2], part); k = re.search(r'road skipped ([\d.]+) km', part)
                # (FAIL with "passed": he won, and the look at the drawn faces of a scene found something; that is another list)
                plays.append((x[2], x[4] == 'passed' and not (k and float(k[1]) > 0), r[1] if r else '?', '?', x[3]))
        for i, ok, secs, fails, fl in plays:
            if i not in M: continue
            if 'HONEST=1' in env and i in CAMP and not (c and 'the land is that of the mission' in git('show', c + ':preview/test_side_late.mjs')): continue          # (before that repair the war camps were empty fields in this test: no tents to walk round)
            blob = core(git('show', f'{c}:game/missions/{i}.json')) if c else '?'
            take(won if ok else lost, i, (when, c or '?', secs, fails, side(i, fl), blob))
rows, good, old, never = [], [], [], []
for i in sorted(M, key=lambda i: (M[i]['ch'], i)):
    if i not in won: never.append(i); rows.append(f"| {M[i]['ch']} | {i} | - | - | - | - | - | - | {'played ' + lost[i][0] + ', not won' if i in lost else 'never'} |"); continue
    when, c, secs, fails, sd, blob = won[i]; day = when[:10]
    if len(c) == 40: c, day = source(c)
    fresh = day >= FROM and blob == M[i]['blob']; (good if fresh else old).append(i); note = 'counts' if fresh else 'mission changed since' if day >= FROM else 'too old'
    if i in lost and lost[i][0] > when: note += f'; lost since ({lost[i][0]})'
    rows.append(f'| {M[i]["ch"]} | {i} | {sd} | {when} | {c} | {secs} | {fails} | {blob} | {note} |')
head = f'''# Honest wins of the main missions

Made by `python3 preview/honest_wins.py`; do not edit the table by hand, the script reads it back.
An honest win: the robot walks, rides, drives and fights the whole mission as a player must; nothing is skipped.
Rule before an APK is ready: every mission has an honest win on a commit of {FROM} or later that has its last change.

**{len(good)} of {len(M)} count.** {len(old)} are won but too old or changed since, {len(never)} were never won in the logs we have.
"Lost" is how often he failed and tried again in that run ("?": the test does not say). A commit with a star is only the test's own snapshot.
"File" is a short mark of the mission file as it was played, its words left out.

| Ch | Mission | Side | Won | Commit | Seconds | Lost | File | Today |
|---|---|---|---|---|---|---|---|---|
'''
open(DOC, 'w', encoding='utf-8').write(head + '\n'.join(rows) + '\n'); print(f'{len(good)} count, {len(old)} old or changed, {len(never)} never, of {len(M)}')
