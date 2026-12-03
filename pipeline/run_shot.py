"""Runs one picture of render.txt:  python pipeline/run_shot.py <name>      (python pipeline/run_shot.py --list prints the names as JSON)

render.txt (repository root) has one picture per line:   name | script | KEY=VALUE KEY=VALUE ...
Lines starting with # and empty lines are ignored.  The picture is written to pipeline/out/<name>.jpg."""
import json, os, re, shlex, subprocess, sys, time
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT)
SCRIPTS = ('city_shot.py', 'street.py')          # the only scripts a line may name
KEY = re.compile(r'^[A-Z][A-Z0-9_]*$')

def shots(path=None):
    out = {}
    for n, line in enumerate(open(path or os.path.join(REPO, 'render.txt'), encoding='utf-8'), 1):
        line = line.strip()
        if not line or line.startswith('#'): continue
        parts = [p.strip() for p in line.split('|')]
        if len(parts) != 3: raise SystemExit('render.txt line %d: want "name | script | KEY=VALUE ..."' % n)
        name, script, rest = parts
        if not re.match(r'^[a-z0-9_]{1,40}$', name): raise SystemExit('render.txt line %d: bad name %r (small letters, digits, _)' % (n, name))
        if name in out: raise SystemExit('render.txt line %d: name %r is used twice' % (n, name))
        if script not in SCRIPTS: raise SystemExit('render.txt line %d: script must be one of %s' % (n, ', '.join(SCRIPTS)))
        env = {}
        for kv in shlex.split(rest):
            k, eq, v = kv.partition('=')
            if not eq or not KEY.match(k) or k in ('OUT', 'PATH', 'HOME') or k.startswith(('LD_', 'PYTHON', 'GITHUB', 'RUNNER')): raise SystemExit('render.txt line %d: bad setting %r' % (n, kv))
            env[k] = v
        out[name] = (script, env)
    if not out: raise SystemExit('render.txt has no pictures')
    return out

if __name__ == '__main__':
    S = shots()
    if sys.argv[1:] == ['--list']:
        print(json.dumps(sorted(S))); sys.exit(0)
    if len(sys.argv) != 2 or sys.argv[1] not in S: raise SystemExit('usage: run_shot.py <name>   names: ' + ', '.join(sorted(S)))
    name = sys.argv[1]; script, env = S[name]; os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
    out = os.path.join(ROOT, 'out', name + '.jpg')
    if os.path.exists(out): os.remove(out)
    t = time.time()
    r = subprocess.run([sys.executable, os.path.join(ROOT, script)], env={**os.environ, **env, 'OUT': out}, cwd=ROOT, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace')
    keep = [l for l in r.stdout.split('\n') if not l.startswith(('Fra:', 'Saved:', ' Time:')) and l.strip()]
    print('\n'.join(keep[-60:]))
    if r.returncode != 0 or 'RENDER OK' not in r.stdout or not os.path.exists(out): raise SystemExit('picture %s FAILED (exit code %s)' % (name, r.returncode))
    secs = time.time() - t
    open(os.path.join(ROOT, 'out', name + '.txt'), 'w').write('%s | %s | %s | %.0f s\n' % (name, script, ' '.join('%s=%s' % kv for kv in env.items()), secs))
    print('picture %s done in %.0f s -> %s' % (name, secs, out))
