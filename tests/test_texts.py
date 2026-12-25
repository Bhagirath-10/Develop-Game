"""Checks of the words of the game (quick, no browser): in the missions and in the word tables of preview/src
- no maker's words or raw ids in a line of the player ("Activity unlocked", item_..., HUD);
- one Hindi spelling for the names and words that had two (पांडव, दंड, इंद्र, गांधार, शांति ...), no चेकपॉइंट, no डायरी;
- nobody is called blind as an insult;
- every item a mission names (reward card, carry chip, "Dropped") has a name in English and Hindi (hud.item);
- everybody who speaks in a mission or stands in it with a label has a name somebody wrote, not one made from his id
  (hud.name: "Soldier mother"); tests/names_to_write.txt keeps the ones still to do, and may only get shorter;
- every outcome the "Your path" page can show has its line in English and Hindi (game/ui/how_it_went.json), and no line is left over.
(LATER: chapters whose old lines are only notes.  None is left.)"""
import json, os, re, sys
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = os.path.join(REPO, 'preview', 'src')
LATER = set()       # (every chapter is done)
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
# "How it went" on the "Your path" page (ui/story.js buildPath): the outcomes campaign.js keeps, but for the plain ones
WENT = 'game/ui/how_it_went.json'; went = json.load(open(os.path.join(REPO, WENT), encoding='utf-8')); shown = set()
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json'): continue
    m = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    if m['kind'] in ('story', 'deed', 'prep', 'random_event'):
        shown |= {(m['id'], o['id']) for o in m.get('outcomes', []) if o['id'] not in ('done', 'fallback', 'plain', 'other')}
for m, o in sorted(shown - {(m, o) for m in went for o in went[m]}):
    fails.append('mission %s, outcome %s has no line for "How it went": add  "%s": {"en": "You ...", "hi": "आपने ..."}  under "%s" in %s (what the player did, at most 9 English words)' % (m, o, o, m, WENT))
for m in went:
    for o, t in went[m].items():
        check((m, o) in shown, '%s: a line for mission %s, outcome %s, which is not there (any more): take it out, or give it the new id' % (WENT, m, o))
        check(re.search('[a-z]', t.get('en', '')) and re.search('[\u0900-\u097f]', t.get('hi', '')), '%s: %s, %s needs both "en" and "hi"' % (WENT, m, o))
        check(len(t.get('en', '').split()) <= 9, '%s: %s, %s has more than 9 English words' % (WENT, m, o))
        for s in t.values():
            bad = FAULTS.search(s); check(not bad, '%s: %s, %s: "%s" in: %s' % (WENT, m, o, bad and bad.group(0), s))
read = lambda p: open(os.path.join(SRC, *p.split('/')), encoding='utf-8').read()
tables = ''.join(read(p) for p in ('game/item_names.js', 'game/text.js', 'game/player/words.js', 'game/economy_words.js'))
for i, f in sorted(items.items()):
    check(re.search(r"\b%s: \{ en: '(?:[^'\\]|\\.)+', hi: '[^']+' \}" % i, tables), 'item %s (%s) has no name in both languages (preview/src/game/item_names.js)' % (i, f))
# "Say it back": every word of every message has its Hindi (game/minigame_words.js), and a small game's own title belongs
# to a small game that is there
mgw = read('game/minigame_words.js'); body = mgw[mgw.index('const RECITE_HI = {'):]; body = body[:body.index('\n};')].replace("\\'", '\u2019')
RECITE = {(a or b or c).lower().replace("'", '\u2019') for a, b, c in re.findall(r"""(?:^|[\s,{])(?:([a-z_]+)|'([^'\n]+)'|"([^"\n]+)"): '""", body)}
games, said = set(), 0
def walk(o, f, flags):
    global said
    if isinstance(o, list): [walk(x, f, flags) for x in o]
    if not isinstance(o, dict): return
    p = o.get('params') if isinstance(o.get('params'), dict) else {}; kind = o.get('minigame') or p.get('minigame') or ('recite_message' if o.get('type') == 'recite' else None)
    if kind and o.get('id') and o.get('type'):
        games.add(f[:-5] + '/' + o['id'])
        if 'recite' in kind and p.get('mode') not in ('tally', 'conch_breath') and not p.get('sequence'):
            t = p.get('message_text'); w = p.get('words') or p.get('verses') or p.get('lines') or (re.split(r'[|\s]+', t) if isinstance(t, str) else flags.get(p.get('message_flag'), []))
            check(w or isinstance(t, dict), '%s: %s has nothing to say back (params.words, verses, message_text or message_flag)' % (f, o['id']))
            for x in w:
                said += 1; k = str(x).lower().replace("'", '\u2019'); check(k in RECITE or k.replace('_', ' ') in RECITE, '%s: "%s" is said back and has no Hindi word (RECITE_HI in preview/src/game/minigame_words.js)' % (f, x))
    [walk(x, f, flags) for x in o.values()]
def kept(o, out):
    if isinstance(o, list): [kept(x, out) for x in o]
    elif isinstance(o, dict):
        v = o.get('value')
        if isinstance(v, str) and '|' in v and (o.get('flag') or o.get('id')): out.setdefault(o.get('flag') or o.get('id'), []).extend(v.split('|'))
        [kept(x, out) for x in o.values()]
    return out
missions = {f: json.load(open(os.path.join(mdir, f), encoding='utf-8')) for f in sorted(os.listdir(mdir)) if f.endswith('.json')}
flags = kept(list(missions.values()), {})
for f, m in missions.items(): walk(m, f, flags)
for k in re.findall(r"^  '([a-z0-9_]+/[a-z0-9_]+)': \[", mgw, re.M): check(k in games, 'the title of a small game that is not there: %s (MG_TITLES in preview/src/game/minigame_words.js)' % k)
# The people: npc ids with a written name (text.js, names_missions_*.js, names_plain.js), or of one word that names_hi.js has
# (npc_karna, npc_a_farmer: there the id itself is the name).  The others are read out of the id word by word.
NAMED = set(re.findall(r"""^  (\w+): \{ en: (?:'[^'\n]+'|"[^"\n]+"), hi: '[^'\n]+' \}""", ''.join(read('game/' + n) for n in ('text.js', 'names_missions_a.js', 'names_missions_b.js', 'names_plain.js')), re.M)) | {'hero', 'narrator'}
WORDS_HI = set(re.findall(r"\b([a-z_]+): '[^'\n]*[\u0900-\u097f]", read('game/names_hi.js')))
people = {}
def folk(o, f):
    if isinstance(o, list): [folk(x, f) for x in o]
    elif isinstance(o, dict):
        for i in (o.get('npc') if o.get('do') == 'spawn_npc' else None, o.get('speaker')):
            if isinstance(i, str) and i: people.setdefault(i, []).append(f[:-5])
        [folk(x, f) for x in o.values()]
for f, m in missions.items(): folk(m, f); people.setdefault(m['giver']['npc'], []).append(f[:-5]) if (m.get('giver') or {}).get('npc') else None
bare = lambda i: re.sub(r'^(?:npc_|p_)(?:[a-z]_)?', '', i)
nameless = {i: f for i, f in people.items() if i not in NAMED and re.sub('^npc_', '', i) not in NAMED and not ('_' not in bare(i) and bare(i) in WORDS_HI)}
TODO = 'tests/names_to_write.txt'; todo = [l.split()[0] for l in open(os.path.join(REPO, TODO), encoding='utf-8') if l.strip() and l[0] != '#']
for i in sorted(set(nameless) - set(todo)): fails.append('%s (%s) has no name: add  %s: { en: "...", hi: "..." }  in preview/src/game/names_plain.js' % (i, nameless[i][0], i))
for i in todo: check(i in nameless, '%s has a name now, or is in no mission: take its line out of %s' % (i, TODO))
# a stage direction ("He nods.") is not said by the one it tells of: the storyteller says it, with no brackets and with his name
def told(o, f):
    for c in o.get('dialogue') or []:
        for i, l in enumerate(c.get('lines') or []):
            for t in ((l.get('text') or {}).get('en', ''), (l.get('text') or {}).get('hi', '')):
                check(not re.fullmatch(r'\s*\([^()]*\)\s*', t), '%s, %s, line %d: %s says only what is in brackets: "%s". Give it to the narrator, without the brackets and with the name of the one it tells of' % (f, c['id'], i + 1, l.get('speaker'), t[:60]))
for f, m in missions.items(): told(m, f)
HINDI = re.compile('\'([^\'\\n]*[\u0900-\u097f][^\'\\n]*)\'')          # the Hindi strings of the word tables
for d, ds, fs in os.walk(SRC):
    for f in fs:
        if not f.endswith(('.js', '.mjs')): continue
        t = open(os.path.join(d, f), encoding='utf-8').read()
        for s in HINDI.findall(t) + re.findall(r"'[^'\n]*Are you blind[^'\n]*'", t):
            bad = FAULTS.search(s)
            check(not bad, '%s: "%s" in: %s' % (os.path.relpath(os.path.join(d, f), REPO), bad and bad.group(0), s[:90]))
for x in fails: print('FAIL  ' + x)
print('%d small games, %d words to say back' % (len(games), said))
print('%d people in the missions, %d of them without a written name (%s)' % (len(people), len(todo), TODO))
print('%d outcomes have their line on "Your path"' % len(shown))
print('%d mission items named, %d old lines in the chapters still to do' % (len(items), len(notes)))
print('%d checks failed' % len(fails) if fails else 'all checks passed'); sys.exit(1 if fails else 0)
