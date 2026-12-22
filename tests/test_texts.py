"""Checks of the words of the game (quick, no browser): in the missions and in the word tables of preview/src
- no maker's words or raw ids in a line of the player ("Activity unlocked", item_..., HUD);
- one Hindi spelling for the names and words that had two (पांडव, दंड, इंद्र, गांधार, शांति ...), no चेकपॉइंट, no डायरी;
- nobody is called blind as an insult;
- every item a mission names (reward card, carry chip, "Dropped") has a name in English and Hindi (hud.item).
The chapters of LATER still have old lines: there the faults are notes; take a chapter out of the list when it is done."""
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = os.path.join(REPO, 'preview', 'src')
LATER = {'ch%02d' % n for n in (1, 2, 3, *range(7, 19))}
FAULTS = re.compile('पाण्ड|दण्ड|इन्द्र|गान्ध|खाण्डव|कुन्ती|शान्ति|सिन्धु|चेकपॉइंट|डायरी|डाक-चौकी|कवायद|अंधे हो|Activity unlocked|Are you blind|'
                    r'\b(?:item|npc|loc|obj)_[a-z]|\bHUD\b')
fails = []; notes = []
def check(ok, msg):
    if not ok: fails.append(msg)
def texts(x):
    if isinstance(x, dict):
        if isinstance(x.get('en'), str) and 'hi' in x: yield from ((x['en'], 'en'), (x['hi'] or '', 'hi'))
        for v in x.values(): yield from texts(v)
    elif isinstance(x, list):
        for v in x: yield from texts(v)

items = {}; mdir = os.path.join(REPO, 'game', 'missions')
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    raw = open(os.path.join(mdir, f), encoding='utf-8').read(); m = json.loads(raw)
    for i in re.findall(r'"(item_[a-z0-9_]+)"', raw): items.setdefault(i, f)
    for t, lang in texts(m):
        bad = FAULTS.search(t)
        if bad: (notes if f[:4] in LATER else fails).append('%s: "%s" in: %s' % (f, bad.group(0), t[:90]))
read = lambda p: open(os.path.join(SRC, *p.split('/')), encoding='utf-8').read()
tables = ''.join(read(p) for p in ('game/item_names.js', 'game/text.js', 'game/player/words.js', 'game/economy_words.js'))
for i, f in sorted(items.items()):
    check(re.search(r"\b%s: \{ en: '(?:[^'\\]|\\.)+', hi: '[^']+' \}" % i, tables), 'item %s (%s) has no name in both languages (preview/src/game/item_names.js)' % (i, f))
HINDI = re.compile('\'([^\'\\n]*[\u0900-\u097f][^\'\\n]*)\'')          # the Hindi strings of the word tables
for d, ds, fs in os.walk(SRC):
    if d == SRC: ds[:] = [x for x in ds if x != 'land']                       # its words are being changed on their own branch
    for f in fs:
        if not f.endswith(('.js', '.mjs')): continue
        t = open(os.path.join(d, f), encoding='utf-8').read()
        for s in HINDI.findall(t) + re.findall(r"'[^'\n]*Are you blind[^'\n]*'", t):
            bad = FAULTS.search(s)
            check(not bad, '%s: "%s" in: %s' % (os.path.relpath(os.path.join(d, f), REPO), bad and bad.group(0), s[:90]))
for x in fails: print('FAIL  ' + x)
print('%d mission items named, %d old lines in the chapters still to do' % (len(items), len(notes)))
print('%d checks failed' % len(fails) if fails else 'all checks passed'); sys.exit(1 if fails else 0)
