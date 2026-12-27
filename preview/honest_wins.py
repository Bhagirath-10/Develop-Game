#!/usr/bin/env python3
# Every main-story mission (story, prep, deed) and its last honest win: a play in which the robot walks, rides and fights as a
# player must (test_review1.mjs clock runs, test_side_late.mjs with HONEST=1).  Reads the logs of the test runs and keeps what
# the table already says, for the logs do not live long.
#      python3 preview/honest_wins.py [folder of logs ...]  >  writes docs/design/23-honest-wins.md, prints the count
# A win counts when its commit is from FROM or later, the mission's file has not changed since, and the log says that the robot had
# no help ("help by the robot: none"): a log without that line (before 574b4f9, and the clock runs) proves nothing about it.
import datetime, glob, hashlib, json, os, re, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); DOC = os.path.join(ROOT, 'docs/design/23-honest-wins.md'); FROM = '2026-12-24'
DIRS = sys.argv[1:] or ['/tmp/gh', '/tmp/local']
def git(*a):
    r = subprocess.run(['git', '-C', ROOT, *a], capture_output=True, text=True); return r.stdout.strip() if r.returncode == 0 else ''

# What of a mission's file cannot change how it is played, and why.  All else counts as a change: people, places, goals, fights,
# clocks, flags, tasks, props, the order of things, what others do during a line (acts), a scene seen from_afar, hero_at.
WORDS = {'en', 'hi', 'key', 'title', 'summary', 'fail_tips', 'tags', 'sources', 'est_minutes'}      # read by people, by no rule (he taps a line on)
CAMERA = {'view', 'view_m', 'shot', 'shake', 'hand', 'to', 'mood', 'anim', 'audio'}                  # of a line only: where the camera looks, the speaker's face and gesture (and show_speaker of a talk)
PRIZES = {'medals', 'rewards'}                                                                        # counted after the play; no goal waits for them
#   show_hint: a line of words on the screen.   start_timer / stop_timer: only of a clock that nothing but a medal reads (an empty list then is the same as none)
LOC = ('at', 'offset_m', 'set', 'clear_radius_m', 'kind')                                             # of a place: where it is and what stands there (its name and note not)
def core(text, places):
    try: m = json.loads(text)
    except ValueError: return '?'
    m = {k: v for k, v in m.items() if k not in PRIZES}
    def words(o):
        if isinstance(o, dict): return {k: words(v) for k, v in o.items() if k not in WORDS}
        return [words(v) for v in o if not (isinstance(v, dict) and v.get('do') == 'show_hint')] if isinstance(o, list) else o
    m = words(m)
    for c in m.get('dialogue', []): c.pop('show_speaker', None); c['lines'] = [{k: v for k, v in l.items() if k not in CAMERA} for l in c['lines']]
    clock = lambda v: isinstance(v, dict) and v.get('do') in ('start_timer', 'stop_timer')
    def bare(o): return {k: bare(v) for k, v in o.items()} if isinstance(o, dict) else [bare(v) for v in o if not clock(v)] if isinstance(o, list) else o
    read = json.dumps(bare(m))
    def out(o): return {k: w for k, w in ((k, out(v)) for k, v in o.items()) if w != []} if isinstance(o, dict) else [out(v) for v in o if not (clock(v) and '"%s"' % v.get('timer') not in read)] if isinstance(o, list) else o
    t = json.dumps(out(m), sort_keys=True); t += json.dumps([[l] + [places[l].get(k) for k in LOC] for l in sorted(set(re.findall(r'loc_[a-z0-9_]+', t))) if l in places], sort_keys=True)
    return hashlib.sha1(t.encode()).hexdigest()[:8]
SPOTS = {}
def spots(c=None):          # the places as they were in commit c (None: now)
    b = git('rev-parse', c + ':game/world/locations.json') if c else 'now'
    if b not in SPOTS: t = git('cat-file', 'blob', b) if c else open(ROOT + '/game/world/locations.json', encoding='utf-8').read(); SPOTS[b] = {l['id']: l for l in json.loads(t)['locations']} if t else {}
    return SPOTS[b]
M = {}
for f in sorted(glob.glob(ROOT + '/game/missions/*.json')):
    m = json.load(open(f, encoding='utf-8'))
    if m.get('kind') in ('story', 'prep', 'deed'): M[m['id']] = {'ch': m['chapter'], 'blob': core(open(f, encoding='utf-8').read(), spots())}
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
# Changes of the game's code that change how a mission is played; the file does not show them.  (commit, why, missions): a win
# counts for these missions only when its commit has that change.  Written by hand.
CODE = [('e517659', 'the way back in the same stage is cut', '''ch01_raising_the_arena ch07_the_old_singer ch09_the_first_honour ch13_kuntis_message ch13_sanjayas_embassy_p
    ch14_linen_for_the_field ch14_the_news_at_night ch16_water_for_the_womens_tents ch17_deed_night_raid_scout ch17_fuel_for_the_pyres
    ch18_a_month_by_the_ganga ch18_the_old_kings_vow'''.split()),
    ('532e242', 'what he brings must be gathered first', '''ch04_prep_digging_tools ch07_deed_captive_kings ch07_the_old_singer ch09_the_ladies_of_chedi ch10_the_jackal_in_the_fire_house ch11_kirmiras_road_p
    ch12_prep_drums_and_torches ch12_prep_the_stable_gate ch12_the_blood_on_the_dice ch13_prep_check_fords ch13_the_camp_ditches_p ch14_the_news_at_night
    ch15_word_for_the_house_of_vidura ch16_the_arrow_carrier_k ch16_the_arrow_carrier_p ch16_water_for_the_womens_tents ch17_fuel_for_the_pyres ch17_prep_the_ditch_gap ch17_prep_the_sleeping_watch ch17_the_last_chariot ch18_a_month_by_the_ganga ch18_the_old_kings_vow'''.split()),
    ('df84bf4', 'the far town stands there now', '''ch07_deed_captive_kings ch07_deed_captive_kings_scout ch07_prep_gate_servant ch07_prep_snataka_garb ch07_the_road_to_girivraja
    ch13_the_two_guests_at_dwaraka ch18_the_caravan_from_dwaraka ch18_the_son_at_manipura'''.split()),
    ('e62aa3d', 'who is chased has a start now, before he was caught in the first seconds', '''ch01_raising_the_arena ch08_the_kamboja_horses ch08_the_lame_relay_horse ch09_the_tribute_count ch10_cushions_for_the_new_hall ch13_the_camp_ditches_k
    ch13_the_two_guests_at_dwaraka ch13_the_wedding_at_upaplavya ch14_linen_for_the_field ch14_the_news_at_night ch15_the_horse_lines_at_night
    ch15_word_for_the_house_of_vidura ch16_shalya_takes_the_reins ch17_the_women_on_the_field ch18_the_turning_of_the_sun ch18_the_white_horse'''.split()),
    ('19d169a', 'the thirteen days pass by themselves now, before the robot turned them', '''ch07_deed_captive_kings'''.split()),
    ('9c42f89', 'who fought or was beaten had no Talk button, the robot talked to him all the same', '''ch09_the_first_honour ch11_karnas_conquest'''.split())]
def has(c, change): return subprocess.run(['git', '-C', ROOT, 'merge-base', '--is-ancestor', change, c], capture_output=True).returncode == 0
# A stage with something to do that took 0 s of the game's time was not played: a goal was done in the moment it began (the
# thief stood beside him, he stood at the place).  Such a win does not count, and the table says which stage.  Named
# exceptions with their reasons: FINE in test_at_once.mjs.
FINE = {tuple(x.split('/')[:2]) for x in re.findall(r"'(\w+/\w+/\w+)': ", open(ROOT + '/preview/test_at_once.mjs', encoding='utf-8').read().split('const OPEN')[0])}
def skipped(i, part):
    t = re.search(r'game time (\d+) s; each stage from second (\{[^}]*\})', part)
    if not t: return ''
    at = list(json.loads(t[2]).items()) + [('', int(t[1]))]; st = {x['id']: x for x in json.load(open(f'{ROOT}/game/missions/{i}.json', encoding='utf-8'))['stages']}
    acts = lambda x: any(o['type'] not in ('watch_cutscene', 'choose') and not o.get('optional') and not (o.get('params') or {}).get('switch_to') for o in st.get(x, {}).get('objectives', []))
    z = [a for (a, t0), (b, t1) in zip(at, at[1:]) if t1 - t0 <= 0 and acts(a) and (i, a) not in FINE]; return ' (0 s: ' + ', '.join(z) + ')' if z else ''
def helped(part):          # what the robot did for him that a thumb cannot do
    part = re.split(r'\n[^\n]*?(?:ok   |FAIL ) *\w+ \(answer', part)[0]; h = re.search(r'help by the robot: ([^\s;]+)', part); return '' if h and h[1] == 'none' else ' (help: ' + h[1] + ')' if h else ' (help not told)'
won, lost = {}, {}          # id -> (when, commit, secs, fails, side, blob)
def take(d, i, row):          # (a play that names no commit never takes the place of one that does)
    if i in d and row[1] == '?' and d[i][1] != '?': return
    if i in d and d[i][1] == '?' and row[1] != '?': d[i] = row; return
    if i in d and d[i][5] == row[5] and ('(help' in row[2]) != ('(help' in d[i][2]):          # (the same mission file: a win without help stands before one whose log does not say so, whichever is newer)
        if '(help' in d[i][2]: d[i] = row
        return
    if i in M and (i not in d or d[i][0] <= row[0]): d[i] = row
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
        if not c and (h := re.match(r'COMMIT ([0-9a-f]{7,40})(\+changes)?', s)):          # local_test.sh's first line
            if h[2]: continue          # (the worktree had open changes: nobody can say what was played)
            c = git('rev-parse', h[1]).strip() or None
        env = re.search(r'^\s*EXTRA: (.*)', s, re.M); env = env[1] if env else ''; both = re.search(r'REVIEW_SIDE=(\w+)', env); plays = []
        for x in re.finditer(r'CLOCK (\w+): (\w+) (\d+) s.*?fails (\d+)', s): plays.append((x[1], x[2] == 'passed', x[3] + helped(''), x[4], 'dharma.side=' + both[1] if both else ''))
        slow = 'HONEST=1' in env or 'road skipped' in s          # (test_side_late.mjs prints the road only for the honest player)
        if slow:
            for x in re.finditer(r'(ok   |FAIL ) *(\w+) \(answer \d+([^)]*)\): (\w+) in', s):
                part = s[x.end():x.end() + 6000]; r = re.search(r'"missionId":"%s".*?"seconds":(\d+)' % x[2], part); k = re.search(r'road skipped ([\d.]+) km', part)
                # (FAIL with "passed": he won, and the look at the drawn faces of a scene found something; that is another list)
                plays.append((x[2], x[4] == 'passed' and not (k and float(k[1]) > 0), (r[1] if r else '?') + (skipped(x[2], part) if x[2] in M else '') + helped(part), '?', x[3]))
        for i, ok, secs, fails, fl in plays:
            if i not in M: continue
            if slow and i in CAMP and not (c and 'the land is that of the mission' in git('show', c + ':preview/test_side_late.mjs')): continue          # (before that repair the war camps were empty fields in this test: no tents to walk round)
            blob = core(git('show', f'{c}:game/missions/{i}.json'), spots(c)) if c else '?'
            if not ok and not c: continue          # (a trial on somebody's desk)
            take(won if ok else lost, i, (when, c or '?', secs, fails, side(i, fl), blob))
rows, good, old, never = [], [], [], []
for i in sorted(M, key=lambda i: (M[i]['ch'], i)):
    if i not in won: never.append(i); rows.append(f"| {M[i]['ch']} | {i} | - | - | - | - | - | - | {'played ' + lost[i][0] + ', not won' if i in lost else 'never'} |"); continue
    when, c, secs, fails, sd, blob = won[i]; day = when[:10]
    if len(c) == 40: c, day = source(c)
    code = next((w for h, w, l in CODE if i in l and not has(c.strip('*'), h)), None)
    fresh = day >= FROM and blob == M[i]['blob'] and not code and '(0 s' not in secs and '(help' not in secs; (good if fresh else old).append(i); note = 'counts' if fresh else 'too old' if day < FROM else 'mission changed since' if blob != M[i]['blob'] and c != '?' else 'commit not known' if c == '?' else 'code changed since: ' + code if code else 'a stage took 0 s, it was not played' if '(0 s' in secs else 'the robot had help' if '(help: ' in secs else 'the log does not say whether the robot had help'
    if i in lost and lost[i][0] > when: note += f'; lost since ({lost[i][0]})'
    rows.append(f'| {M[i]["ch"]} | {i} | {sd} | {when} | {c} | {secs} | {fails} | {blob} | {note} |')
head = f'''# Honest wins of the main missions

Made by `python3 preview/honest_wins.py`; do not edit the table by hand, the script reads it back.
An honest win: the robot walks, rides and drives the whole mission as a player must; nothing is skipped. Its fights prove only that they begin and end: it strikes past guard, dodge and armour (34 of 90 to 200 health every half second). Whether a player can win a fight, and how hard it is, says only 24-fight-measures.md.
Rule before an APK is ready: every mission has an honest win on a commit of {FROM} or later that has its last change.

**{len(good)} of {len(M)} count.** {len(old)} are won but too old or changed since, {len(never)} were never won in the logs we have.
A stage in brackets after the seconds took 0 s: a goal was done in the moment it began, so the win does not count.
Nor does one with "help" after the seconds: the robot did something for him that a thumb cannot do, or the log does not say that it did not (plays before Dec 25, 12:14, and the clock runs).
"Lost" is how often he failed and tried again in that run ("?": the test does not say). A commit with a star is only the test's own snapshot.
"File" is a short mark of the mission as it was played: its file and the spots of its places, without words, camera, medals and rewards (the list with the reasons is at the top of the script). When it differs from today's, the win no longer counts.

| Ch | Mission | Side | Won | Commit | Seconds | Lost | File | Today |
|---|---|---|---|---|---|---|---|---|
'''
open(DOC, 'w', encoding='utf-8').write(head + '\n'.join(rows) + '\n'); print(f'{len(good)} count, {len(old)} old or changed, {len(never)} never, of {len(M)}')
