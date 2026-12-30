"""Fast checks that need no Blender: every script compiles, render.txt is valid, every texture the code names is in the
repository and listed in ASSETS.md, the design generators run and write the screens."""
import os, py_compile, re, subprocess, sys, tempfile
REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = os.path.join(REPO, 'pipeline')
sys.path.insert(0, P)
fails = []
def check(ok, msg):
    print(('ok    ' if ok else 'FAIL  ') + msg)
    if not ok: fails.append(msg)

# 1. scripts compile
for d in ('pipeline', 'design', 'tests'):
    for f in sorted(os.listdir(os.path.join(REPO, d))):
        if f.endswith('.py'):
            try: py_compile.compile(os.path.join(REPO, d, f), doraise=True); ok = True
            except py_compile.PyCompileError as e: ok = False; print(e)
            check(ok, 'compiles: %s/%s' % (d, f))

# 2. render.txt
import run_shot
try:
    S = run_shot.shots(); check(True, 'render.txt: %d pictures (%s)' % (len(S), ', '.join(sorted(S))))
    for name, (script, env) in S.items():
        w, h, spp = int(env.get('W', 960)), int(env.get('H', 540)), int(env.get('SPP', 32))
        check(w <= 3840 and h <= 2160 and spp <= 1024, 'render.txt %s: size %dx%d, %d samples within limits' % (name, w, h, spp))
except SystemExit as e:
    check(False, 'render.txt: %s' % e)

# 3. textures named in the code exist and have a licence line
src = open(os.path.join(P, 'real.py')).read(); assets = open(os.path.join(REPO, 'ASSETS.md')).read()
for f in sorted(set(re.findall(r"'([A-Za-z0-9_]+\.(?:jpg|png|hdr))'", src))):
    where = 'tree/tex' if os.path.exists(os.path.join(P, 'tree/tex', f)) else 'tex'
    check(os.path.exists(os.path.join(P, where, f)), 'texture in repository: %s/%s' % (where, f))
for d in ('tex', 'tree/tex'):
    for f in sorted(os.listdir(os.path.join(P, d))):
        check(f in assets or re.sub(r'_(color|rough)\.jpg$', '_*.jpg', f) in assets, 'licence listed in ASSETS.md: %s/%s' % (d, f))
for f in sorted(set(re.findall(r"\('(tree_[A-Za-z0-9_]+\.json)'", src))):
    check(os.path.exists(os.path.join(P, 'tree', f + '.gz')), 'tree model in repository: %s.gz' % f)

# 4. the design generators write the screens
with tempfile.TemporaryDirectory() as tmp:
    r = subprocess.run([sys.executable, os.path.join(REPO, 'design', 'gen_city.py')], env={**os.environ, 'DESIGN_OUT': tmp}, capture_output=True, text=True)
    made = sorted(f for f in os.listdir(tmp) if f.endswith('.dc.html'))
    check(r.returncode == 0, 'design generators run' + ('' if r.returncode == 0 else ': ' + r.stderr[-300:]))
    for want in ('Orgs', 'Work', 'Levels', 'Sources', 'CityAir', 'CityStreet', 'CityMap'):
        f = os.path.join(tmp, want + '.dc.html')
        check(os.path.exists(f) and os.path.getsize(f) > 1500 and '</html>' in open(f, encoding='utf-8').read(), 'screen written: %s' % want)

# 5. every job of every workflow runs only in a public repository (owner's rule: no Actions in a private repository)
W = os.path.join(REPO, '.github', 'workflows')
for f in sorted(os.listdir(W)):
    if not f.endswith('.yml'): continue
    text = open(os.path.join(W, f)).read().split('\njobs:\n', 1)[-1]
    for job, body in re.findall(r'^  ([A-Za-z0-9_-]+):\s*\n((?:(?:    .*)?\n)*)', text, re.M):
        cond = re.search(r'^    if:(.*)$', body, re.M)
        check(bool(cond) and "github.event.repository.visibility == 'public'" in cond.group(1),
              'workflow %s job %s: runs only in a public repository' % (f, job))

# 6. every workflow file is valid YAML (GitHub rejects a broken file without running any job, e.g. an unquoted ": " in a step name)
try:
    import yaml
except ImportError:
    yaml = None
check(yaml is not None, 'PyYAML installed for the workflow syntax check (pip install pyyaml)')
if yaml:
    for f in sorted(os.listdir(W)):
        if not f.endswith('.yml'): continue
        try:
            doc = yaml.safe_load(open(os.path.join(W, f))); err = '' if isinstance(doc, dict) and 'jobs' in doc else 'no jobs'
        except yaml.YAMLError as e:
            err = str(e).replace('\n', ' ')[:200]
        check(not err, 'workflow %s: valid YAML%s' % (f, ': ' + err if err else ''))
        # GitHub also rejects a step whose with:/env: is empty (null), which plain YAML allows
        empty = [] if err else ['%s step %s %s' % (j, i + 1, k) for j, job in (doc.get('jobs') or {}).items()
                                for i, st in enumerate(job.get('steps') or []) for k in ('with', 'env') if k in st and not st[k]]
        check(not empty, 'workflow %s: no empty with:/env: in a step%s' % (f, ': ' + ', '.join(empty) if empty else ''))

# 7. actions from outside are pinned to a full commit id, with the version behind it as a comment (a tag can be moved by others)
for f in sorted(os.listdir(W)):
    if not f.endswith('.yml'): continue
    uses = re.findall(r'^\s*(?:- )?uses:\s*(.+?)\s*$', open(os.path.join(W, f)).read(), re.M)
    loose = [u for u in uses if not u.startswith('./') and not re.fullmatch(r'[\w.-]+/[\w./-]+@[0-9a-f]{40}  # v\d+(\.\d+)+', u)]
    check(not loose, 'workflow %s: outside actions pinned to a commit%s' % (f, ': ' + ', '.join(loose) if loose else ''))

# 7b. who may write to the repository. The APK players download (a release) is replaced by one job only, on the branch game-pipeline
# only; by default a job may only read; a job that may write runs no action of others and installs nothing with npm.
if yaml:
    MAIN = "github.ref == 'refs/heads/game-pipeline'"; writers = []
    for f in sorted(os.listdir(W)):
        if not f.endswith('.yml'): continue
        doc = yaml.safe_load(open(os.path.join(W, f))) or {}
        check(doc.get('permissions') == {'contents': 'read'}, 'workflow %s: read only unless a job says otherwise' % f)
        for j, job in (doc.get('jobs') or {}).items():
            runs = '\n'.join(str(st.get('run', '')) for st in job.get('steps') or [])
            if re.search(r'gh release (create|upload|edit|delete)|refs/tags/|/releases\b(?!/download/)', runs):
                writers.append('%s %s' % (f, j))
                check(re.search(r"\) && \(%s && [^|]*\) \}\}$" % re.escape(MAIN), str(job.get('if'))) is not None, 'workflow %s job %s: a release is written on the branch game-pipeline only' % (f, j))
            if job.get('steps') and (job.get('permissions') or {}).get('contents') == 'write':
                bad = [st['uses'] for st in job['steps'] if not st.get('uses', 'actions/').startswith('actions/')] + re.findall(r'\bnp[mx] \w+', runs)
                check(not bad, 'workflow %s job %s: may write, so it runs no outside action and no npm%s' % (f, j, ': ' + ', '.join(bad) if bad else ''))
    # (the spoken lines have a release of their own, "voices": files the app downloads and checks against the list inside the APK, no program)
    check(writers == ['android.yml publish', 'voices.yml publish'], 'workflows: one job writes the APK\'s release and one the spoken lines\' (%s)' % ', '.join(writers))
    if os.path.exists(os.path.join(W, 'voices.yml')):
        steps = [st for st in yaml.safe_load(open(os.path.join(W, 'voices.yml')))['jobs']['publish']['steps']]
        check(not any(x in str(steps) for x in ('android-preview', '.apk')) and not any('checkout' in str(st.get('uses')) for st in steps), 'workflow voices.yml: it never touches the APK\'s release, and no code of the game runs where it may write')

# 8. the app's pack list (ContentPacks.java, run on this machine's Java): addresses over https only, plain http only from this machine itself
JAVA = [os.path.join(REPO, 'android', f) for f in ('app/src/main/java/com/rathayuga/preview/ContentPacks.java', 'test/ContentPacksRun.java')]
urls = {'https': 'https://github.com/o/r/releases/download/x/a.zip', 'local': 'http://127.0.0.1:8080/a.zip',                  # taken
        'plain': 'http://github.com/a.zip', 'looks1': 'http://127.0.0.1.example.com/a.zip', 'looks2': 'http://127.0.0.1@example.com/a.zip',
        'looks3': 'http://127.0.0.1:80@example.com/a.zip', 'noslash': 'httpsx.example.com/a.zip', 'ftp': 'ftp://example.com/a.zip', 'file': 'file:///a.zip'}
with tempfile.TemporaryDirectory() as tmp:
    try:
        r = subprocess.run(['javac', '-nowarn', '-d', tmp] + JAVA, capture_output=True, text=True); err = r.stderr[-400:] if r.returncode else ''
    except FileNotFoundError: err = 'javac not found (needs a JDK 17)'
    check(not err, 'pack list: the downloader compiles' + (': ' + err if err else ''))
    if not err:
        with open(os.path.join(tmp, 'content.txt'), 'w') as f:
            f.write('# id\tbytes\tsha256\turl\n' + ''.join('%s\t1\t%s\t%s\n' % (k, 'a' * 64, u) for k, u in urls.items()))
        # no "online" file, so it asks no address: the first line it prints is the list it took
        p = subprocess.Popen(['java', '-cp', tmp, 'ContentPacksRun', os.path.join(tmp, 'content.txt'), os.path.join(tmp, 'files'), os.path.join(tmp, 'online')],
                             stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True)
        line = p.stdout.readline(); p.kill(); p.wait()
        took = re.findall(r'"id":"(\w+)"', line)
        check(took == ['https', 'local'], 'pack list: plain http is refused (taken: %s)' % (', '.join(took) or 'none: ' + line[:200]))

# 6. no name twice in one object of a game file: the last one silently takes the place of the first (a merge of two
# branches that each gave an objective its "params" lost a medal's flag, a mission lost two of its three tips)
import glob, json
for f in sorted(glob.glob(os.path.join(REPO, 'game', '**', '*.json'), recursive=True)):
    twice = []
    def once(pairs):
        names = [k for k, _ in pairs]; twice.extend(sorted({k for k in names if names.count(k) > 1})); return dict(pairs)
    json.load(open(f, encoding='utf-8'), object_pairs_hook=once)
    if twice: check(False, '%s: %s stands twice in one object' % (os.path.relpath(f, REPO), ', '.join(twice)))
check(True, 'game files: every name once in its object')

print('\n%d checks failed' % len(fails) if fails else '\nall checks passed')
sys.exit(1 if fails else 0)
