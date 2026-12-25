#!/usr/bin/env python3
"""Hindi tells whether a woman or a man speaks ("I go": jaati hoon / jaata hoon).  Every line of a named person must say what
the roster says of that person: his or her body is built from the roster.  Found with it: Nila and Shona, two women, spoke
as men in seven lines.      python3 tests/test_speech.py      (PROVE=0: without the second part)"""
import glob, json, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHE = re.compile(r'(ती|रही|चुकी) हूँ|(ूँगी|ऊँगी)(?=[ ।,?!;]|$)|मैं [^।?!]*(ती|रही|गई|आई) थी(?=[ ।,]|$)')
HE = re.compile(r'(ता|रहा|चुका) हूँ|(ूँगा|ऊँगा)(?=[ ।,?!;]|$)|मैं [^।?!]*(ता|रहा|गया|आया) था(?=[ ।,]|$)')
QUOTE = re.compile(r"'[^']*'|\"[^\"]*\"|“[^”]*”|‘[^’]*’")          # somebody else's words

def walk(o):
    if isinstance(o, dict):
        yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def look(missions, sex):
    wrong, n = [], 0
    for name, m in missions:
        for o in walk(m):
            who, text = str(o.get('speaker') or ''), o.get('text')
            s = sex.get(who[4:] if who.startswith('npc_') else who)
            if s not in ('male', 'female') or not isinstance(text, dict) or not text.get('hi'): continue
            hi = QUOTE.sub('', text['hi']); she, he = bool(SHE.search(hi)), bool(HE.search(hi))
            if she == he: continue                               # says nothing, or speaks of both
            n += 1
            if ('female' if she else 'male') != s: wrong.append((name, who, s, text['hi']))
    return n, wrong

roster = json.load(open(os.path.join(ROOT, 'game/characters/roster.json'), encoding='utf-8'))
sex = {c['id']: c.get('sex') for k in ('ambient', 'characters') for c in roster.get(k, [])}
missions = [(os.path.basename(f)[:-5], json.load(open(f, encoding='utf-8'))) for f in sorted(glob.glob(os.path.join(ROOT, 'game/missions/**/*.json'), recursive=True))]
n, wrong = look(missions, sex); bad = 0
print(('PASS' if n > 300 and not wrong else 'FAIL') + f' whoever speaks Hindi speaks as the woman or man the roster says: {n} lines that tell it, {len(wrong)} wrong'); bad += n <= 300 or bool(wrong)
for w in wrong: print('  ', *w, sep=' | ')
if os.environ.get('PROVE') != '0':
    k = look(missions, {**sex, 'o_nila': 'male'})[1]; print(('PASS' if k else 'FAIL') + f' with Nila as a man in the roster the check fails ({len(k)} lines)'); bad += not k
print('FAILED' if bad else 'PASSED'); sys.exit(1 if bad else 0)
