"""Which characters and world tiles the page ships, counted from the game's data (no list kept by hand).

    python pipeline/cast_plan.py                 a report: every character and tile, and what uses it
    python pipeline/cast_plan.py chars|tiles     a JSON list (for the build workflows)
    python pipeline/cast_plan.py json            {"chars": [...], "tiles": [...], "first": {id: first chapter}} (preview/pack_split.mjs)

Characters: every person of game/characters/roster.json who appears in a mission (a spawn, a speaker, a person an
objective names: npc_<id>) or by name in the preview's own scenes (the cold open, tales, jobs, letters, townsfolk ...),
and every ordinary body of game/characters/bodies.json.  Tiles: the whole of Hastinapura and Varanavata, and every
tile a secret or a strange sight is placed on (curio_spots.js and mystery_spots.js: at a built tile's own things), and the
tiles at the towns' edge that missions use twice or more.  The
other places of the missions and jobs stand on the land made at run time (preview/src/land, doc 04 C9);
RUN_TIME_LAND=0 lists their tiles too (about 110)."""
import glob, json, math, os, re, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
G = os.path.join(REPO, 'game'); SRC = os.path.join(REPO, 'preview', 'src')
sys.path.insert(0, ROOT)
TOWNS = ('hastinapura', 'varanavata')
load = lambda *p: json.load(open(os.path.join(G, *p), encoding='utf-8'))

def missions():
    return {os.path.basename(f)[:-5]: json.load(open(f, encoding='utf-8')) for f in sorted(glob.glob(os.path.join(G, 'missions', '*.json')))}

def strings(o):
    if isinstance(o, str): yield o
    elif isinstance(o, dict):
        for k, v in o.items():
            if k not in ('text', 'title', 'summary', 'notes', 'sources', 'description'): yield from strings(v)
    elif isinstance(o, list):
        for v in o: yield from strings(v)

def spawns(o):
    if isinstance(o, dict):
        if o.get('do') == 'spawn_npc': yield o
        for v in o.values(): yield from spawns(v)
    elif isinstance(o, list):
        for v in o: yield from spawns(v)

def chars():
    """{id: dict(missions, spawns, page, first, why)} in the order they matter."""
    roster = {c['id']: c for c in load('characters', 'roster.json')['characters']}
    bodies = load('characters', 'bodies.json')['bodies']
    use = {}
    def note(i, **kw):
        u = use.setdefault(i, dict(missions=set(), spawns=0, page=set(), first=99))
        if 'm' in kw: u['missions'].add(kw['m']); u['first'] = min(u['first'], kw['ch'])
        if 'sp' in kw: u['spawns'] += 1
        if 'page' in kw: u['page'].add(kw['page'])
    for mid, m in missions().items():
        ch = int(m.get('chapter') or (m.get('requires') or {}).get('chapter') or 1) if isinstance(m.get('chapter') or 1, int) else 1
        for s in set(strings(m)):
            if s.startswith('npc_') and s[4:] in roster: note(s[4:], m=mid, ch=ch)
        for sp in spawns(m):
            i = str(sp.get('npc') or sp.get('npc_id') or sp.get('id') or '')
            if i.startswith('npc_') and i[4:] in roster: note(i[4:], sp=1)
    # the page's own people: PEOPLE, tales, jobs, shops, meetings, letters ... name a built body or a person
    for f in sorted(glob.glob(os.path.join(SRC, '**', '*.js'), recursive=True)):
        t = open(f, encoding='utf-8').read(); name = os.path.relpath(f, SRC)
        for i in set(re.findall(r"(?:char|body|npc|from|who): \[?'(?:npc_)?([a-z0-9_]+)'", t)) | set(re.findall(r"'npc_([a-z0-9_]+)'", t)):
            if i in roster: note(i, page=name)
    for i in ('p_sainik',): note(i, page='the hero')
    for b in bodies: note(b['id'], page='bodies.json')
    out = {}
    for i, u in sorted(use.items(), key=lambda kv: (kv[0] not in roster, -len(kv[1]['missions']), kv[0])):
        if i in roster and not u['missions'] and not u['page']: continue
        out[i] = dict(missions=len(u['missions']), spawns=u['spawns'], page=sorted(u['page']), first=u['first'], named=i in roster)
    return out

def places():
    """{loc id: (x km, y km)} as the page places them (game.js location, systems.js rawPlace)."""
    W = load('world', 'regions.json'); L = {l['id']: l for l in load('world', 'locations.json')['locations']}
    poi = {p['id']: p['pos_km'] for r in W['regions'] for p in r.get('poi') or [] if p.get('pos_km')}
    town = {s['id']: s['pos_km'] for r in W['regions'] for s in r.get('settlements') or []}
    def at(i, depth=0):
        l = L.get(i)
        if not l or depth > 6: return None
        a = l.get('at') or {}; a = {'poi': a} if isinstance(a, str) else a
        b = poi.get(a.get('poi')) or town.get(a.get('settlement')) or (at(a['location'], depth + 1) if a.get('location') else None)
        o = l.get('offset_m') or [0, 0]
        return b and (b[0] + o[0] / 1000.0, b[1] + o[1] / 1000.0)
    return {i: at(i) for i in L}

tile_of = lambda p: 't_%02d_%02d' % (math.floor(p[0]), math.floor(p[1]))
def spots(name):
    t = open(os.path.join(SRC, 'game', name), encoding='utf-8').read()
    t = re.sub(r'//.*', '', t)
    return [(float(a), float(b)) for a, b in re.findall(r'\[(\d+\.\d{3,}), (\d+\.\d{3,})\]', t)]

# the ground of every other place is made at run time (preview/src/land, doc 04 C9); test_cast.mjs checks that it is there
def run_time_land(): return os.environ.get('RUN_TIME_LAND', '1') == '1'

def tiles():
    """{tile id: dict(towns, places: {loc: missions}, spots)} for every tile of the heartland something stands on."""
    import world_plan as WP, tile_build as TB
    W = TB.load_world(); use = {}
    get = lambda t: use.setdefault(t, dict(towns=[], places={}, page=set(), spots=0))
    for s in TOWNS:
        for t in WP.pick_one('settlement ' + s, W): get(t)['towns'].append(s)
    P = places(); known = {t['id'] for t in W['tiles']}
    for mid, m in missions().items():
        for s in set(strings(m)):
            if s.startswith('loc_') and P.get(s):
                t = tile_of(P[s])
                if t in known: d = get(t)['places']; d[s] = d.get(s, 0) + 1
    for f in sorted(glob.glob(os.path.join(SRC, '**', '*.js'), recursive=True)):
        t = open(f, encoding='utf-8').read()
        for s in set(re.findall(r"'(loc_[a-z0-9_]+)'", t)):
            if P.get(s) and tile_of(P[s]) in known: get(tile_of(P[s]))['page'].add(s)
    for f in ('curio_spots.js', 'mystery_spots.js'):
        for p in spots(f):
            if tile_of(p) in known: get(tile_of(p))['spots'] += 1
    return use

def pick_tiles(use=None):
    use = use or tiles(); land = run_time_land()
    town = {t for t, u in use.items() if u['towns']}
    xy = lambda t: tuple(int(v) for v in t.split('_')[1:])
    # the fields at the town's own edge that missions use twice or more: the hero sees them from the walls
    beside = lambda t: any(abs(xy(t)[0] - xy(o)[0]) + abs(xy(t)[1] - xy(o)[1]) == 1 for o in town) and sum(use[t]['places'].values()) >= 2
    return sorted(t for t, u in use.items() if t in town or u['spots'] or beside(t) or (not land and (u['places'] or u['page'])))

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'report'
    if what == 'chars': print(json.dumps(list(chars())))
    elif what == 'tiles': print(json.dumps(pick_tiles()))
    elif what == 'json':
        c = chars(); print(json.dumps(dict(chars=list(c), tiles=pick_tiles(), first={i: u['first'] for i, u in c.items()})))
    else:
        c = chars(); roster = load('characters', 'roster.json')['characters']
        print('CHARACTERS: %d (%d named, %d ordinary bodies)' % (len(c), sum(u['named'] for u in c.values()), sum(not u['named'] for u in c.values())))
        for i, u in c.items(): print('  %-22s %3d missions %3d spawns  first ch %2d  %s' % (i, u['missions'], u['spawns'], u['first'], ', '.join(u['page'][:4])))
        print('  not shipped (no mission or scene uses them): ' + ', '.join(r['id'] for r in roster if r['id'] not in c))
        t = tiles(); p = pick_tiles(t)
        print('TILES: %d shipped of %d used; the rest: %s' % (len(p), len(t), 'the run-time land (preview/src/land)' if run_time_land() else 'nothing makes that ground'))
        for i, u in sorted(t.items(), key=lambda kv: -sum(kv[1]['places'].values())):
            print('  %s %-8s %-24s %3d uses of %2d places, %d page places, %d spots  %s' % ('*' if i in p else ' ', i, '+'.join(u['towns']), sum(u['places'].values()), len(u['places']), len(u['page']), u['spots'], ', '.join(sorted(u['places'], key=lambda s: -u['places'][s])[:4])))
