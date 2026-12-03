"""Reads nightly.txt for the nightly farm:  python pipeline/nightly_plan.py  -> lines "key=value" for $GITHUB_OUTPUT

nightly.txt lines (# starts a comment):
    parts: tests, world, characters, render, catalogue     which farms to run, in this order of the chain
    world: chapter 1                                      the request for world.yml (see world.txt)
    characters: priority 1                                the request for characters.yml (see characters.txt)
Every request is checked here with the same planners the farms use, so a bad line stops the chain at once."""
import json, os, sys
ROOT = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.dirname(ROOT); sys.path.insert(0, ROOT)
PARTS = ('tests', 'world', 'characters', 'render', 'catalogue')

def read(path=None):
    cfg = dict(parts=list(PARTS), world='chapter 1', characters='priority 1')
    path = path or os.path.join(REPO, 'nightly.txt')
    for n, line in enumerate(open(path, encoding='utf-8') if os.path.exists(path) else [], 1):
        line = line.split('#', 1)[0].strip()
        if not line: continue
        k, sep, v = line.partition(':'); k = k.strip(); v = v.strip()
        if not sep or k not in ('parts', 'world', 'characters'): raise SystemExit('nightly.txt line %d: want "parts:", "world:" or "characters:"' % n)
        if k == 'parts':
            cfg['parts'] = [p.strip() for p in v.split(',') if p.strip()]
            bad = [p for p in cfg['parts'] if p not in PARTS]
            if bad: raise SystemExit('nightly.txt line %d: unknown parts %s (known: %s)' % (n, ', '.join(bad), ', '.join(PARTS)))
        else: cfg[k] = v
    return cfg

def check(cfg):
    import world_plan, tile_build, char_plan
    if 'world' in cfg['parts']: world_plan.pick(cfg['world'], tile_build.load_world())
    if 'characters' in cfg['parts']:
        roster = json.load(open(os.path.join(REPO, 'game', 'characters', 'roster.json'), encoding='utf-8'))
        char_plan.pick(cfg['characters'], roster['characters'])

if __name__ == '__main__':
    cfg = read(); check(cfg)
    print('parts=' + ','.join(cfg['parts'])); print('world=' + cfg['world']); print('characters=' + cfg['characters'])
