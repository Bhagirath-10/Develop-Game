"""Builds the parts of the browser page (characters, tiles, props, animals) and reuses what is already built.

    python pipeline/page_build.py plan N                 the build jobs: JSON [{part, ids, key}], N of them for characters
    python pipeline/page_build.py missing <ids...>       which of them are not in the store yet
    python pipeline/page_build.py build <ids...>         builds the missing ones (JOBS at a time) and puts all of them in
                                                         pipeline/out/{chars,world,props,animals}/<id>
Ids: char:karna, tile:t_08_09, props, animals.

A built thing is kept in pipeline/out/store/<id>/<key>/ (the workflow page.yml keeps that folder in the Actions cache).
Its key is a hash of the code and data it is made from and of its own entry, so a changed character is built again and
the others are not.  After a build the store holds only the keys asked for."""
import concurrent.futures as cf, hashlib, json, os, shutil, subprocess, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT); OUT = os.path.join(ROOT, 'out')
STORE = os.path.join(OUT, 'store')
sys.path.insert(0, ROOT)
P = lambda *names: [os.path.join('pipeline', n) for n in names]
W = lambda *names: [os.path.join('game', 'world', n) for n in names]
SCENE = P('lib_scene.py', 'lib_outfit.py', 'wardrobe.py')
LAND = P('tile_build.py', 'tile_export.py', 'city.py', 'dressing.py', 'life_plan.py', 'world_shape.py', 'real.py', 'pbr_lib.py', 'lib_scene.py') + W('regions.json', 'life.json') + [os.path.join('pipeline', 'tex', f) for f in ('sand.jpg', 'wool.jpg', 'PaintedPlaster017_Color.jpg', 'Wood049_Color.jpg', 'WoodFloor050_Color.jpg')]
SOURCES = {
    'char': P('char_build.py', 'body_mpfb.py', 'anim.py') + SCENE,
    'tile': LAND, 'animals': P('animals.py', 'lib_scene.py'),
    'props': P('props.py', 'animals.py') + LAND,
}
# what the builds are run with (part of the key)
ENV = {
    'char': dict(BODY_BACKEND='mpfb', CLOTH_SIM='1', SPP='16'),
    'tile': dict(GRID_M='10', SPP='8', VIEW='0'), 'props': {}, 'animals': {},
}
NEED = {'char': '%s.glb', 'tile': '%s.json', 'props': 'catalogue.json', 'animals': 'catalogue.json'}
kind = lambda i: i.split(':')[0]
name = lambda i: i.split(':')[-1]
_files = {}
def _sha(path):
    if path not in _files:
        b = open(os.path.join(REPO, path), 'rb').read()
        _files[path] = hashlib.sha256(b.replace(b'\r\n', b'\n')).hexdigest()
    return _files[path]

_entries = None
def entry(i):
    global _entries
    if kind(i) != 'char': return None
    if _entries is None: import char_build as CB; _entries = CB.load_roster()
    c = _entries[name(i)]           # only what the build reads: a new note or chapter list does not build him again
    return {k: v for k, v in c.items() if k not in ('notes', 'sources', 'voice', 'chapters', 'looks', 'priority', 'playable', 'plays', 'suits', 'royal', 'hi', 'skin_name', 'for')}

def key(i):
    k = kind(i); parts = [i, json.dumps(ENV[k], sort_keys=True), json.dumps(entry(i), sort_keys=True), os.environ.get('MPFB_SHA', '') if k == 'char' else '',
                          os.environ.get('MAKEHUMAN_SHA', '') if k == 'char' else '', _sha('requirements.txt')]
    if k == 'tile':                 # the mission places inside the tile are kept free of houses (tile_build.clear_spots)
        L = json.load(open(os.path.join(REPO, 'game', 'world', 'locations.json'), encoding='utf-8'))['locations']
        parts.append(json.dumps([(l['id'], l.get('at'), l.get('offset_m'), l['clear_radius_m']) for l in L if l.get('clear_radius_m')], sort_keys=True))
    return hashlib.sha256('\n'.join(parts + [f + ' ' + _sha(f) for f in SOURCES[k]]).encode()).hexdigest()[:20]

def folder(i):
    k = kind(i); return os.path.join(OUT, dict(char='chars', tile='world').get(k, k), *([name(i)] if k in ('char', 'tile') else []))
def stored(i): return os.path.join(STORE, i.replace(':', '_'), key(i))
def have(i):
    n = NEED[kind(i)]; return os.path.exists(os.path.join(stored(i), n % name(i) if '%' in n else n))

def build_one(i):
    k = kind(i); t = time.time(); dst = folder(i); shutil.rmtree(dst, ignore_errors=True)
    cmd = [sys.executable, os.path.join(ROOT, {'char': 'char_build.py', 'tile': 'tile_build.py', 'props': 'props.py', 'animals': 'animals.py'}[k])] + ([name(i)] if k in ('char', 'tile') else [])
    log = ''
    for go in (1, 2):               # Blender fails now and then: once more
        r = subprocess.run(cmd, cwd=REPO, env=dict(os.environ, **ENV[k]), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
        log = '\n'.join(l for l in r.stdout.splitlines() if not l.startswith(('Fra:', 'Saved:', ' Time:', 'Time:')) and l.strip())
        n = NEED[k]; ok = os.path.exists(os.path.join(dst, n % name(i) if '%' in n else n))
        if ok: break
    print('::group::%s: %s, %d s%s\n%s\n::endgroup::' % (i, 'built' if ok else 'FAILED', time.time() - t, '' if go == 1 else ' (second try)', '\n'.join(log.splitlines()[-(12 if ok else 80):])), flush=True)
    if not ok: return False
    s = stored(i); shutil.rmtree(os.path.dirname(s), ignore_errors=True); os.makedirs(s)
    for r_, _, fs in os.walk(dst):
        for f in fs:
            if f.endswith(('.blend', '.blend1')): continue
            to = os.path.join(s, os.path.relpath(r_, dst)); os.makedirs(to, exist_ok=True); shutil.copy2(os.path.join(r_, f), to)
    return True

def plan(n):
    import cast_plan
    ch = ['char:' + c for c in cast_plan.chars()]; ti = ['tile:' + t for t in cast_plan.pick_tiles()]
    # a character stays in the same part whatever else is on the list (else he would be missing in his new part's cache)
    at = lambda i: int(hashlib.md5(i.encode()).hexdigest(), 16) % n
    parts = [('chars-%d' % j, [c for c in ch if at(c) == j]) for j in range(n)] + [('tiles', ti), ('props', ['props', 'animals'])]
    # the cache's name: the part and everything in it (the newest cache of the part is taken when this one is not there)
    return [dict(part=p, ids=' '.join(ids), key=hashlib.sha256(' '.join(i + '=' + key(i) for i in ids).encode()).hexdigest()[:20]) for p, ids in parts if ids]

if __name__ == '__main__':
    what, args = sys.argv[1], sys.argv[2:]
    if what == 'plan': print(json.dumps(plan(int(args[0]) if args else 6)))
    elif what == 'missing': print(' '.join(i for i in args if not have(i)))
    elif what == 'build':
        todo = [i for i in args if not have(i)]; t = time.time()
        if any(kind(i) == 'tile' for i in todo):          # the shared textures once, not by two tiles at a time
            import pbr_lib; pbr_lib.ensure(os.path.join(OUT, 'world', 'textures'))
        with cf.ThreadPoolExecutor(int(os.environ.get('JOBS', '1'))) as ex: list(ex.map(build_one, todo))
        names = {i.replace(':', '_') for i in args}; lost = []
        for d in os.listdir(STORE) if os.path.isdir(STORE) else []:
            if d not in names: shutil.rmtree(os.path.join(STORE, d), ignore_errors=True)
        for i in args:
            if not have(i): lost.append(i); continue
            d = folder(i); shutil.rmtree(d, ignore_errors=True); shutil.copytree(stored(i), d)
        msg = '%d reused, %d built in %d min, %d failed%s' % (len(args) - len(todo), len(todo) - len(lost), (time.time() - t) / 60, len(lost), (': ' + ' '.join(lost)) if lost else '')
        print(msg)
        if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write(msg + '\n')
        sys.exit(1 if lost else 0)
